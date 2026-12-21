import { calcularAsignatura } from "./calculo";
import { estadisticasSemestre, normalizar, notasPendientes } from "./semestre";
import { escalasPredefinidas } from "./escalas-predefinidas";
import type { Asignatura, Escala } from "./tipos";

/** Una asignatura cursada (un intento), con su nombre y código. */
export type IntentoCarrera = {
  /** Con id y repiteDe, una repetición se reconoce aunque cambie de nombre. */
  id?: string;
  /** El intento del que es repetición (issue #43), si se trajo de otro. */
  repiteDe?: string | null;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
};

/** Un semestre, con sus asignaturas; la lista va en orden cronológico. */
export type SemestreCarrera = {
  /** Si lo trae, pasa tal cual a porSemestre (para enlazarlo). */
  id?: string;
  nombre: string;
  asignaturas: IntentoCarrera[];
};

export type NotaDestacada = { nombre: string; semestre: string; nota: number };

export type EstadisticasCarrera = {
  /** Todas las notas en 0–10; null si no hay nada que contar. */
  mediaPonderada: number | null;
  mediaBasica: number | null;
  /** Cada asignatura una vez, con su mejor intento. */
  mediaMejorIntento: number | null;
  /** Solo las aprobadas, cada una con su mejor nota. */
  mediaAprobadas: number | null;
  /** Si alguna asignatura se ha cursado más de una vez. */
  hayRepetidas: boolean;
  /** Asignaturas distintas aprobadas. */
  superadas: number;
  /** Intentos suspendidos (ya no pueden aprobar) y en curso. */
  suspendidas: number;
  enCurso: number;
  ectsConseguidos: number;
  /** ECTS de cada asignatura distinta (del último intento). */
  ectsTotales: number;
  /** Solo entre las terminadas (sin notas pendientes). */
  mejor: NotaDestacada | null;
  peor: NotaDestacada | null;
  reparto: {
    suspenso: number;
    aprobado: number;
    notable: number;
    sobresaliente: number;
  };
  /** Media de cada semestre, en 0–10. */
  porSemestre: { id?: string; nombre: string; media: number | null }[];
  /** La escala más común entre las asignaturas: la del gráfico. */
  escala: Escala;
};

const EPSILON = 1e-9;

/**
 * Lo que identifica una asignatura entre semestres, para reconocer que se
 * repite: su código, o, sin código, su nombre sin mayúsculas, tildes ni
 * espacios de más. Por encima de esto manda el enlace de una repetición
 * (repiteDe, #43) y, cuando exista, la plantilla de la librería (#19).
 */
export function claveAsignatura({
  nombre,
  codigo,
}: {
  nombre: string;
  codigo: string | null;
}): string {
  const limpio = (texto: string) =>
    texto
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
  const conCodigo = codigo?.trim();
  return conCodigo ? `codigo:${limpio(conCodigo)}` : `nombre:${limpio(nombre)}`;
}

type Intento = {
  clave: string;
  nombre: string;
  semestre: string;
  ects: number;
  nota: number;
  estado: "aprobada" | "suspensa" | "en_curso";
  terminada: boolean;
};

const media = (notas: number[]) =>
  notas.length === 0 ? null : notas.reduce((a, b) => a + b, 0) / notas.length;

/**
 * La clave de cada intento siguiendo los enlaces de repetición: una copia
 * toma la de su original (y esta, la de la suya). Si la original ya no está,
 * vale su código o su nombre.
 */
function claveConRepeticiones(semestres: SemestreCarrera[]) {
  const porId = new Map<string, IntentoCarrera>();
  for (const s of semestres)
    for (const a of s.asignaturas) if (a.id) porId.set(a.id, a);
  const clave = (a: IntentoCarrera, vistos: Set<string>): string => {
    const original = a.repiteDe ? porId.get(a.repiteDe) : undefined;
    // `vistos` corta un ciclo, que no debería existir pero no colgaría.
    if (original?.id && !vistos.has(original.id))
      return clave(original, vistos.add(original.id));
    return claveAsignatura(a);
  };
  return (a: IntentoCarrera) => clave(a, new Set(a.id ? [a.id] : []));
}

/** El expediente de toda la carrera (issue #42). */
export function estadisticasCarrera(
  semestres: SemestreCarrera[],
): EstadisticasCarrera {
  const clave = claveConRepeticiones(semestres);
  // Solo los intentos con una nota válida (los pesos cuadran).
  const intentos: Intento[] = semestres.flatMap((s) =>
    s.asignaturas.flatMap((intento) => {
      const { nombre, asignatura } = intento;
      const r = calcularAsignatura(asignatura);
      if (!r.valida) return [];
      return [
        {
          clave: clave(intento),
          nombre,
          semestre: s.nombre,
          ects: asignatura.creditos ?? 0,
          nota: normalizar(r.notaActual, asignatura.escala),
          estado: r.estado,
          terminada: notasPendientes(asignatura) === 0,
        },
      ];
    }),
  );

  const porClave = new Map<string, Intento[]>();
  for (const i of intentos)
    porClave.set(i.clave, [...(porClave.get(i.clave) ?? []), i]);
  const grupos = [...porClave.values()];
  const mejorDe = (lista: Intento[]) =>
    lista.reduce((a, b) => (b.nota > a.nota ? b : a));

  const ectsConMedia = intentos.reduce((t, i) => t + i.ects, 0);
  const aprobadasPorAsignatura = grupos.flatMap((g) => {
    const aprobados = g.filter((i) => i.estado === "aprobada");
    return aprobados.length > 0 ? [mejorDe(aprobados)] : [];
  });

  const terminadas = intentos.filter((i) => i.terminada);
  const destacada = (i: Intento): NotaDestacada => ({
    nombre: i.nombre,
    semestre: i.semestre,
    nota: i.nota,
  });
  const reparto = { suspenso: 0, aprobado: 0, notable: 0, sobresaliente: 0 };
  for (const i of terminadas) {
    if (i.estado !== "aprobada") reparto.suspenso++;
    else if (i.nota >= 9 - EPSILON) reparto.sobresaliente++;
    else if (i.nota >= 7 - EPSILON) reparto.notable++;
    else reparto.aprobado++;
  }

  return {
    mediaPonderada:
      ectsConMedia > 0
        ? intentos.reduce((t, i) => t + i.nota * i.ects, 0) / ectsConMedia
        : null,
    mediaBasica: media(intentos.map((i) => i.nota)),
    mediaMejorIntento: media(grupos.map((g) => mejorDe(g).nota)),
    mediaAprobadas: media(aprobadasPorAsignatura.map((i) => i.nota)),
    hayRepetidas: grupos.some((g) => g.length > 1),
    superadas: aprobadasPorAsignatura.length,
    suspendidas: intentos.filter((i) => i.estado === "suspensa").length,
    enCurso: intentos.filter((i) => i.estado === "en_curso").length,
    ectsConseguidos: aprobadasPorAsignatura.reduce((t, i) => t + i.ects, 0),
    ectsTotales: grupos.reduce((t, g) => t + (g.at(-1)?.ects ?? 0), 0),
    mejor:
      terminadas.length > 0
        ? destacada(terminadas.reduce((a, b) => (b.nota > a.nota ? b : a)))
        : null,
    peor:
      terminadas.length > 0
        ? destacada(terminadas.reduce((a, b) => (b.nota < a.nota ? b : a)))
        : null,
    reparto,
    escala: escalaMasComun(
      semestres.flatMap((s) => s.asignaturas.map((a) => a.asignatura.escala)),
    ),
    porSemestre: semestres.map((s) => {
      const e = estadisticasSemestre(s.asignaturas.map((a) => a.asignatura));
      return {
        id: s.id,
        nombre: s.nombre,
        media: e.mediaPonderada ?? e.mediaSimple,
      };
    }),
  };
}

/** La escala que más se repite; a igualdad, la primera. Sin ninguna, la española. */
function escalaMasComun(escalas: Escala[]): Escala {
  const cuenta = new Map<string, { escala: Escala; veces: number }>();
  for (const escala of escalas) {
    const clave = [
      escala.min,
      escala.max,
      escala.aprobado,
      escala.decimales,
    ].join("|");
    const previa = cuenta.get(clave);
    cuenta.set(clave, { escala, veces: (previa?.veces ?? 0) + 1 });
  }
  let mejor: { escala: Escala; veces: number } | undefined;
  for (const c of cuenta.values())
    if (!mejor || c.veces > mejor.veces) mejor = c;
  return mejor?.escala ?? escalasPredefinidas.espana;
}

/**
 * La carrera en la que se suele trabajar (issue #47): la del último semestre
 * o, si una carrera es más nueva que él (se acaba de crear), esa. Las fechas
 * son ISO 8601, que se ordenan bien como texto.
 */
export function carreraReciente<C extends { id: string; creadoEn: string }>(
  carreras: C[],
  semestres: { carreraId: string; creadoEn: string }[],
): C | undefined {
  const ultimaVez = (c: C) =>
    semestres
      .filter((s) => s.carreraId === c.id)
      .reduce((max, s) => (s.creadoEn > max ? s.creadoEn : max), c.creadoEn);
  return carreras.reduce<C | undefined>(
    (mejor, c) => (!mejor || ultimaVez(c) > ultimaVez(mejor) ? c : mejor),
    undefined,
  );
}

/**
 * La carrera actual: la última que se consultó en «Mi carrera» o, si no hay
 * ninguna (o ya no existe), la de actividad más reciente.
 */
export function carreraActual<C extends { id: string; creadoEn: string }>(
  carreras: C[],
  semestres: { carreraId: string; creadoEn: string }[],
  consultadaId?: string,
): C | undefined {
  return (
    carreras.find((c) => c.id === consultadaId) ??
    carreraReciente(carreras, semestres)
  );
}
