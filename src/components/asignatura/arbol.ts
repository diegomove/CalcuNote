import type {
  Asignatura,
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

/** Devuelve una copia de la asignatura con la nota de la hoja `id` cambiada. */
export function conNota(
  asignatura: Asignatura,
  id: string,
  nota: number | null,
): Asignatura {
  const cambiar = (componentes: Componente[]): Componente[] =>
    componentes.map((c) => {
      if (esBloque(c)) return { ...c, hijos: cambiar(c.hijos) };
      return c.id === id ? { ...c, nota } : c;
    });
  return { ...asignatura, componentes: cambiar(asignatura.componentes) };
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
