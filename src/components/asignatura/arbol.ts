import type {
  Asignatura,
  Bonus,
  Componente,
  OpcionAplicada,
  OpcionesEvaluacion,
} from "@/domain";

/*
 * Recorridos del árbol de componentes que necesita la interfaz (no el cálculo,
 * que hace el motor de src/domain): pesos efectivos para la tira, nombres para
 * los mensajes y cambiar la nota de una hoja.
 */

export type HojaConPeso = {
  id: string;
  nombre: string;
  minimo?: number;
  nota: number | null;
  /** Peso en la nota final, entre 0 y 1 (puede pasar de 1 si se sube nota). */
  peso: number;
};

const esBloque = (c: Componente) => "hijos" in c;

/** Pesos que fija una opción de más arriba, por id (herencia, ADR-0013 §7). */
export type Heredados = ReadonlyMap<string, number>;

function opcionAplicada(
  evaluacion: OpcionesEvaluacion,
  bloqueId: string | null,
  aplicadas: OpcionAplicada[],
) {
  const aplicada = aplicadas.find((o) => o.bloqueId === bloqueId);
  return (
    evaluacion.opciones.find((o) => o.id === aplicada?.opcionId) ??
    evaluacion.opciones[0]
  );
}

/**
 * Peso de un componente dentro de su nivel, en %: con la opción aplicada en
 * el nivel si la hay; si no, el que fije una opción de más arriba o el suyo.
 */
export function pesoEnNivel(
  componente: Componente,
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
  aplicadas: OpcionAplicada[],
  heredados: Heredados = new Map(),
): number {
  if (!evaluacion) return heredados.get(componente.id) ?? componente.peso;
  return (
    opcionAplicada(evaluacion, bloqueId, aplicadas)?.pesos[componente.id] ?? 0
  );
}

/** Los pesos heredados para los niveles de debajo de uno. */
export function heredadosBajo(
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
  aplicadas: OpcionAplicada[],
  heredados: Heredados = new Map(),
): Heredados {
  const opcion = evaluacion && opcionAplicada(evaluacion, bloqueId, aplicadas);
  if (!opcion) return heredados;
  return new Map([...heredados, ...Object.entries(opcion.pesos)]);
}

export function hojasConPeso(
  asignatura: Asignatura,
  aplicadas: OpcionAplicada[],
): HojaConPeso[] {
  const recorrer = (
    componentes: Componente[],
    evaluacion: OpcionesEvaluacion | undefined,
    bloqueId: string | null,
    factor: number,
    heredados: Heredados,
  ): HojaConPeso[] =>
    componentes.flatMap((c) => {
      const peso =
        (factor * pesoEnNivel(c, evaluacion, bloqueId, aplicadas, heredados)) /
        100;
      const abajo = heredadosBajo(evaluacion, bloqueId, aplicadas, heredados);
      if (esBloque(c))
        return recorrer(c.hijos, c.evaluacion, c.id, peso, abajo);
      return [
        { id: c.id, nombre: c.nombre, minimo: c.minimo, nota: c.nota, peso },
      ];
    });

  return recorrer(
    asignatura.componentes,
    asignatura.evaluacion,
    null,
    1,
    new Map(),
  );
}

export function nombresPorId(asignatura: Asignatura): Map<string, string> {
  const nombres = new Map<string, string>();
  const recorrer = (componentes: Componente[]) => {
    for (const c of componentes) {
      nombres.set(c.id, c.nombre);
      if (esBloque(c)) recorrer(c.hijos);
    }
  };
  recorrer(asignatura.componentes);
  return nombres;
}

/**
 * Devuelve una copia de la asignatura con la nota de la hoja `id` cambiada,
 * o la del bonus cuyo elemento es `id` (ADR-0017).
 */
export function conNota(
  asignatura: Asignatura,
  id: string,
  nota: number | null,
): Asignatura {
  const enBonus = <T extends { bonus?: Bonus | undefined }>(x: T): T =>
    x.bonus?.elemento.id === id
      ? { ...x, bonus: { ...x.bonus, elemento: { ...x.bonus.elemento, nota } } }
      : x;
  const cambiar = (componentes: Componente[]): Componente[] =>
    componentes.map((c) => {
      if (esBloque(c)) return enBonus({ ...c, hijos: cambiar(c.hijos) });
      return enBonus(c.id === id ? { ...c, nota } : c);
    });
  return enBonus({
    ...asignatura,
    componentes: cambiar(asignatura.componentes),
  });
}

/**
 * Cambia la forma elegida («la que yo elija») de la asignatura entera
 * (bloqueId null) o de un bloque.
 */
export function conElegida(
  asignatura: Asignatura,
  bloqueId: string | null,
  opcionId: string,
): Asignatura {
  const elegir = (e: OpcionesEvaluacion | undefined) =>
    e && { ...e, elegida: opcionId };
  if (bloqueId === null) {
    const evaluacion = elegir(asignatura.evaluacion);
    return evaluacion ? { ...asignatura, evaluacion } : asignatura;
  }
  const cambiar = (componentes: Componente[]): Componente[] =>
    componentes.map((c) => {
      if (!esBloque(c)) return c;
      if (c.id !== bloqueId) return { ...c, hijos: cambiar(c.hijos) };
      const evaluacion = elegir(c.evaluacion);
      return evaluacion ? { ...c, evaluacion } : c;
    });
  return { ...asignatura, componentes: cambiar(asignatura.componentes) };
}

/** La forma de evaluar que se aplica y sus condiciones aún sin decidir. */
export type FormaAplicada = {
  nombre: string;
  /**
   * En «depende de una condición», mientras la rama no esté decidida: sus
   * condiciones que aún no tienen todas las notas.
   */
  pendientes: { componenteId: string; minimo: number }[];
};

/** Formas que aún pueden aplicarse en cada nivel «en orden» (del motor). */
type Posibles = { bloqueId: string | null; opcionIds: string[] }[];

/**
 * La forma de evaluar de la asignatura entera que se está aplicando, para
 * mostrarla en el panel. Con «la que yo elija» no: ya está el desplegable.
 */
export function formaAplicada(
  asignatura: Asignatura,
  aplicadas: OpcionAplicada[],
  posibles: Posibles,
): FormaAplicada | null {
  const { evaluacion } = asignatura;
  if (!evaluacion || evaluacion.modo === "elegida") return null;
  const aplicada = aplicadas.find((o) => o.bloqueId === null);
  const opcion = evaluacion.opciones.find((o) => o.id === aplicada?.opcionId);
  if (!opcion) return null;
  // Solo las opciones «en orden» que no son la última tienen condiciones, y
  // solo importan mientras otra forma siga siendo posible: si la condición
  // ya se cumple seguro (aunque falten notas), la rama está decidida.
  const decidida =
    (posibles.find((p) => p.bloqueId === null)?.opcionIds.length ?? 1) <= 1;
  const conCondiciones =
    evaluacion.modo === "en_orden" &&
    opcion !== evaluacion.opciones.at(-1) &&
    !decidida;
  const pendientes = conCondiciones
    ? Object.entries(opcion.minimos ?? {}).flatMap(([componenteId, minimo]) =>
        minimo !== null && !evaluado(asignatura.componentes, componenteId)
          ? [{ componenteId, minimo }]
          : [],
      )
    : [];
  return { nombre: opcion.nombre, pendientes };
}

/** true si el componente `id` tiene ya todas sus notas. */
function evaluado(componentes: Componente[], id: string): boolean {
  const completo = (c: Componente): boolean =>
    esBloque(c) ? c.hijos.every(completo) : c.nota !== null;
  const buscar = (cs: Componente[]): Componente | undefined => {
    for (const c of cs) {
      if (c.id === id) return c;
      const dentro = esBloque(c) ? buscar(c.hijos) : undefined;
      if (dentro) return dentro;
    }
    return undefined;
  };
  const componente = buscar(componentes);
  return componente !== undefined && completo(componente);
}
