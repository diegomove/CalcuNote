import { candidatas, reglasDelNivel, type Elecciones } from "./opciones";
import { EPSILON } from "./precision";
import { topeDe } from "./reglas";
import type {
  Asignatura,
  Componente,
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
};

type Contexto = {
  /** Si se da, los huecos se tratan como si tuvieran esta nota (escenarios). */
  relleno?: number | undefined;
  /** Opción que se fuerza en los niveles en modo «mejor». */
  elecciones: Elecciones;
};

export function evaluarAsignatura(
  asignatura: Asignatura,
  { relleno, elecciones = new Map() }: Partial<Contexto> = {},
): Resumen {
  return evaluarNivel(asignatura.componentes, asignatura.evaluacion, null, {
    relleno,
    elecciones,
  });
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
  const hijos = new Map(
    componentes.map((c) => [c, evaluarComponente(c, contexto)] as const),
  );
  const forzada = contexto.elecciones.get(bloqueId);
  const intentos = candidatas(evaluacion, forzada).map((opcion) =>
    evaluarConOpcion(componentes, hijos, opcion, bloqueId),
  );
  // En modo «mejor» se descartan las opciones con algún mínimo incumplido (de
  // un hijo o de más abajo, porque también llevaría al tope), salvo que lo
  // incumplan todas. De las que quedan, la de más nota (si empatan, la primera).
  const incumplidos = (i: Resumen) =>
    i.motivos.filter(
      (m): m is MinimoIncumplido => m.tipo === "minimo_incumplido",
    );
  const validos = intentos.filter((i) => incumplidos(i).length === 0);
  const elegibles = validos.length > 0 ? validos : intentos;
  const elegido = elegibles.reduce((elegido, intento) =>
    intento.nota > elegido.nota + EPSILON ? intento : elegido,
  );
  const descartes = intentos
    .filter((i) => incumplidos(i).length > 0 && i.nota > elegido.nota + EPSILON)
    .flatMap((i) =>
      incumplidos(i).map((m): OpcionDescartada => ({
        tipo: "opcion_descartada",
        bloqueId,
        opcionId: i.opcionId ?? "",
        componenteId: m.componenteId,
        minimo: m.minimo,
        nota: m.nota,
      })),
    );
  const { nota, evaluado, motivos, aplicadas } = elegido;
  return { nota, evaluado, motivos: [...motivos, ...descartes], aplicadas };
}

type Intento = Resumen & { opcionId: string | undefined };

function evaluarConOpcion(
  componentes: Componente[],
  hijos: Map<Componente, Resumen>,
  opcion: Opcion | undefined,
  bloqueId: string | null,
): Intento {
  let suma = 0;
  let evaluado = true;
  const motivos: Motivo[] = [];
  const propios: MinimoIncumplido[] = [];
  const aplicadas: OpcionAplicada[] = [];
  if (opcion) aplicadas.push({ bloqueId, opcionId: opcion.id });
  for (const { componente, peso, minimo } of reglasDelNivel(
    componentes,
    opcion,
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
  return {
    nota: suma / 100,
    evaluado,
    motivos: [...motivos, ...propios],
    aplicadas,
    opcionId: opcion?.id,
  };
}

function evaluarComponente(
  componente: Componente,
  contexto: Contexto,
): Resumen {
  if ("hijos" in componente) {
    return evaluarNivel(
      componente.hijos,
      componente.evaluacion,
      componente.id,
      contexto,
    );
  }
  const nota = componente.nota ?? contexto.relleno ?? null;
  return {
    nota: nota ?? 0,
    evaluado: nota !== null,
    motivos: [],
    aplicadas: [],
  };
}
