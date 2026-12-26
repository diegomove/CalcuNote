import {
  candidatas,
  clavePosible,
  condicionesDe,
  heredar,
  reglasDelNivel,
  SIN_HERENCIA,
  type Condiciones,
  type Herencia,
  type Elecciones,
  type Posibles,
} from "./opciones";
import { EPSILON } from "./precision";
import { topeDe } from "./reglas";
import type {
  Asignatura,
  Bonus,
  Componente,
  Escala,
  MinimoIncumplido,
  Motivo,
  Opcion,
  OpcionAplicada,
  OpcionDescartada,
  OpcionesEvaluacion,
} from "./tipos";

/** Lo que sabemos de un componente (o de un nivel) tras recorrerlo. */
export type Resumen = {
  /** Media ponderada, con los huecos a 0. */
  nota: number;
  /** true si no queda ningún hueco que cuente. */
  evaluado: boolean;
  /** Mínimos incumplidos en este subárbol, de abajo arriba. */
  motivos: Motivo[];
  /** Opción aplicada en cada nivel con opciones del subárbol. */
  aplicadas: OpcionAplicada[];
  /** Niveles «en orden» del subárbol y las opciones que aún se pueden aplicar en cada uno. */
  ramas: { bloqueId: string | null; posibles: string[] }[];
  /** Nota de cada componente por debajo de este, para las condiciones sobre nietos. */
  notas: ReadonlyMap<string, Estado>;
};

type Estado = { nota: number; evaluado: boolean };

type Contexto = {
  /** Si se da, los huecos se tratan como si tuvieran esta nota (escenarios). */
  relleno?: number | undefined;
  /** Opción que se fuerza en los niveles en modo «mejor». */
  elecciones: Elecciones;
  /** Lo que fijan las opciones aplicadas más arriba. */
  herencia: Herencia;
  /** Para recortar la nota con bonus al máximo (ADR-0017). */
  escala: Escala;
};

export function evaluarAsignatura(
  asignatura: Asignatura,
  { relleno, elecciones = new Map() }: Partial<Contexto> = {},
): Resumen {
  const contexto = {
    relleno,
    elecciones,
    herencia: SIN_HERENCIA,
    escala: asignatura.escala,
  };
  return conBonus(
    evaluarNivel(asignatura.componentes, asignatura.evaluacion, null, contexto),
    asignatura.bonus,
    contexto,
  );
}

/**
 * Multiplica la nota del bloque por el factor del bonus, sin pasar del
 * máximo de la escala (ADR-0017). Sin nota en el bonus, el factor es 1, y
 * también si no se cumple alguna condición. Las condiciones se miran con la
 * nota actual (huecos a 0), así que si se cumplen, es seguro.
 */
function conBonus(
  resumen: Resumen,
  bonus: Bonus | undefined,
  { relleno, escala }: Contexto,
): Resumen {
  if (!bonus) return resumen;
  const cumple = (bonus.condicion?.todas ?? []).every(
    ({ componenteId, minimo }) => {
      const estado =
        componenteId === null ? resumen : resumen.notas.get(componenteId);
      return estado !== undefined && estado.nota >= minimo - EPSILON;
    },
  );
  if (!cumple) return resumen;
  const nota = bonus.elemento.nota ?? relleno ?? null;
  const factor =
    1 +
    (((nota ?? escala.min) - escala.min) / (escala.max - escala.min)) *
      (bonus.porcentaje / 100);
  return {
    ...resumen,
    nota: Math.min(resumen.nota * factor, escala.max),
    evaluado: resumen.evaluado && nota !== null,
  };
}

/** Opciones «en orden» que aún se pueden aplicar, con las notas que ya hay. */
export function posiblesDe(asignatura: Asignatura): Posibles {
  return new Set(
    evaluarAsignatura(asignatura).ramas.flatMap((r) =>
      r.posibles.map((id) => clavePosible(r.bloqueId, id)),
    ),
  );
}

/** Aplica el tope si hay mínimos incumplidos y, si no, el máximo de la escala. */
export function notaFinal(resumen: Resumen, asignatura: Asignatura): number {
  const incumple = resumen.motivos.some((m) => m.tipo === "minimo_incumplido");
  const techo = incumple ? topeDe(asignatura) : asignatura.escala.max;
  return Math.min(resumen.nota, techo);
}

/**
 * Recorre el árbol una sola vez, en postorden (los hijos antes que el padre).
 * Los mínimos de cada hijo se comprueban aquí, en el nivel del padre, porque
 * dependen de la opción que se aplique.
 */
function evaluarNivel(
  componentes: Componente[],
  evaluacion: OpcionesEvaluacion | undefined,
  bloqueId: string | null,
  contexto: Contexto,
): Resumen {
  const forzada = contexto.elecciones.get(bloqueId);
  // Los hijos se evalúan con cada opción, porque la opción puede cambiar
  // pesos y mínimos de más abajo (herencia).
  const intentos = candidatas(evaluacion, forzada).map((opcion) => {
    const condiciones = condicionesDe(evaluacion, opcion);
    const abajo = {
      ...contexto,
      herencia: heredar(contexto.herencia, opcion, condiciones),
    };
    const hijos = new Map(
      componentes.map((c) => [c, evaluarComponente(c, abajo)] as const),
    );
    return evaluarConOpcion(
      componentes,
      hijos,
      opcion,
      bloqueId,
      condiciones,
      contexto.herencia,
    );
  });
  const enOrden = evaluacion?.modo === "en_orden";
  const { elegido, descartados } = enOrden
    ? elegirEnOrden(intentos)
    : elegirMejor(intentos);
  const descartes = descartados.flatMap(({ intento, incumplidos }) =>
    incumplidos.map((m): OpcionDescartada => ({
      tipo: "opcion_descartada",
      bloqueId,
      opcionId: intento.opcionId,
      componenteId: m.componenteId,
      minimo: m.minimo,
      nota: m.nota,
    })),
  );
  // Las ramas de los hijos se recogen con todas las opciones del nivel.
  const ramas = juntarRamas(intentos.flatMap((i) => i.ramas));
  if (enOrden && forzada === undefined) {
    ramas.unshift({ bloqueId, posibles: posiblesEnOrden(intentos) });
  }
  const { nota, evaluado, motivos, aplicadas, notas } = elegido;
  return {
    nota,
    evaluado,
    motivos: [...motivos, ...descartes],
    aplicadas,
    ramas,
    notas,
  };
}

/** Un mismo nivel «en orden» puede salir con varias opciones de arriba: se unen sus posibles. */
function juntarRamas(ramas: Resumen["ramas"]): Resumen["ramas"] {
  const porNivel = new Map<string | null, Set<string>>();
  for (const { bloqueId, posibles } of ramas) {
    const vistos = porNivel.get(bloqueId) ?? new Set();
    posibles.forEach((p) => vistos.add(p));
    porNivel.set(bloqueId, vistos);
  }
  return [...porNivel].map(([bloqueId, posibles]) => ({
    bloqueId,
    posibles: [...posibles],
  }));
}

type Intento = Resumen & {
  /** "" si el nivel no tiene opciones. */
  opcionId: string;
  /** Condiciones «en orden» de esta opción que ya no se cumplen. */
  incumplidas: MinimoIncumplido[];
  /**
   * true si cada condición se cumple seguro, pase lo que pase en los huecos:
   * el hijo ya llega con los huecos a 0. Con un «en orden» anidado en el hijo
   * es una aproximación.
   */
  segura: boolean;
};

type Eleccion = {
  elegido: Intento;
  descartados: { intento: Intento; incumplidos: MinimoIncumplido[] }[];
};

/**
 * Modo «mejor» (y «elegida», con una sola candidata): se descartan las opciones
 * con algún mínimo incumplido (de un hijo o de más abajo, porque también
 * llevaría al tope), salvo que lo incumplan todas. De las que quedan, la de
 * más nota (si empatan, la primera). Se explican las descartadas que habrían
 * dado más nota.
 */
function elegirMejor(intentos: Intento[]): Eleccion {
  const incumplidos = (i: Intento) =>
    i.motivos.filter(
      (m): m is MinimoIncumplido => m.tipo === "minimo_incumplido",
    );
  const validos = intentos.filter((i) => incumplidos(i).length === 0);
  const elegibles = validos.length > 0 ? validos : intentos;
  const elegido = elegibles.reduce((elegido, intento) =>
    intento.nota > elegido.nota + EPSILON ? intento : elegido,
  );
  const descartados = intentos
    .filter((i) => incumplidos(i).length > 0 && i.nota > elegido.nota + EPSILON)
    .map((intento) => ({ intento, incumplidos: incumplidos(intento) }));
  return { elegido, descartados };
}

/**
 * Modo «en orden» (CASE WHEN … ELSE): la primera opción sin condiciones
 * incumplidas. Una condición aún sin nota no está incumplida, así que
 * mientras no se sepa, se aplica la primera. La última no tiene condiciones:
 * es el ELSE. Se explican todas las opciones saltadas.
 */
function elegirEnOrden(intentos: Intento[]): Eleccion {
  // Con una opción forzada (escenarios) puede no cumplirse: se aplica igual.
  const elegido =
    intentos.find((i) => i.incumplidas.length === 0) ??
    intentos.reduce((_, ultima) => ultima);
  const descartados = intentos
    .slice(0, intentos.indexOf(elegido))
    .map((intento) => ({ intento, incumplidos: intento.incumplidas }));
  return { elegido, descartados };
}

/**
 * Opciones «en orden» que todavía se pueden aplicar: se recorren en orden,
 * saltando las que ya incumplen alguna condición, hasta la primera cuyas
 * condiciones se cumplen seguro. Si no se llega a ninguna así, el ELSE (la
 * última) también es posible.
 */
function posiblesEnOrden(intentos: Intento[]): string[] {
  const posibles: string[] = [];
  for (const [k, intento] of intentos.entries()) {
    const esElse = k === intentos.length - 1;
    if (!esElse && intento.incumplidas.length > 0) continue;
    posibles.push(intento.opcionId);
    if (esElse || intento.segura) break;
  }
  return posibles;
}

function evaluarConOpcion(
  componentes: Componente[],
  hijos: Map<Componente, Resumen>,
  opcion: Opcion | undefined,
  bloqueId: string | null,
  condiciones: Condiciones,
  herencia: Herencia,
): Intento {
  let suma = 0;
  let evaluado = true;
  let segura = true;
  const motivos: Motivo[] = [];
  const propios: MinimoIncumplido[] = [];
  const aplicadas: OpcionAplicada[] = [];
  if (opcion) aplicadas.push({ bloqueId, opcionId: opcion.id });
  for (const { componente, peso, minimo } of reglasDelNivel(
    componentes,
    opcion,
    condiciones,
    herencia,
  )) {
    const hijo = hijos.get(componente);
    if (!hijo) continue;
    // Se multiplica por el peso entero (70) y se divide una sola vez al final:
    // 70·7/100 da 4.9, pero 0.7·7 da 4.8999999999999995.
    suma += peso * hijo.nota;
    evaluado &&= hijo.evaluado;
    motivos.push(...hijo.motivos);
    aplicadas.push(...hijo.aplicadas);
    // Un mínimo solo se incumple cuando el componente está totalmente evaluado;
    // mientras quede algún hueco, de eso se encarga la nota necesaria.
    if (minimo !== undefined && hijo.evaluado && hijo.nota < minimo - EPSILON) {
      propios.push({
        tipo: "minimo_incumplido",
        componenteId: componente.id,
        minimo,
        nota: hijo.nota,
      });
    }
  }
  // Notas de todo el subárbol, para las condiciones (pesen o no en la opción).
  const notas = new Map<string, Estado>();
  for (const [componente, hijo] of hijos) {
    notas.set(componente.id, hijo);
    hijo.notas.forEach((estado, id) => notas.set(id, estado));
  }
  const incumplidas: MinimoIncumplido[] = [];
  for (const [componenteId, condicion] of condiciones) {
    const hijo = notas.get(componenteId);
    if (!hijo) continue;
    segura &&= hijo.nota >= condicion - EPSILON;
    if (hijo.evaluado && hijo.nota < condicion - EPSILON) {
      incumplidas.push({
        tipo: "minimo_incumplido",
        componenteId,
        minimo: condicion,
        nota: hijo.nota,
      });
    }
  }
  return {
    nota: suma / 100,
    evaluado,
    motivos: [...motivos, ...propios],
    aplicadas,
    opcionId: opcion?.id ?? "",
    incumplidas,
    segura,
    ramas: [...hijos.values()].flatMap((h) => h.ramas),
    notas,
  };
}

function evaluarComponente(
  componente: Componente,
  contexto: Contexto,
): Resumen {
  if ("hijos" in componente) {
    return conBonus(
      evaluarNivel(
        componente.hijos,
        componente.evaluacion,
        componente.id,
        contexto,
      ),
      componente.bonus,
      contexto,
    );
  }
  const nota = componente.nota ?? contexto.relleno ?? null;
  return conBonus(
    {
      nota: nota ?? 0,
      evaluado: nota !== null,
      motivos: [],
      aplicadas: [],
      ramas: [],
      notas: new Map(),
    },
    componente.bonus,
    contexto,
  );
}
