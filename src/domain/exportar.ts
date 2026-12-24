import * as z from "zod";

import { calcularAsignatura } from "./calculo";
import { estadisticasCarrera } from "./carrera";
import { escalasPredefinidas } from "./escalas-predefinidas";
import { esquemaAsignatura } from "./esquemas";
import { EPSILON } from "./precision";
import { estadisticasSemestre } from "./semestre";
import type {
  Asignatura,
  Bonus,
  Componente,
  Escala,
  OpcionesEvaluacion,
} from "./tipos";

/** Lo que hace falta de la copia completa para hacer las tablas (issue #23). */
export const esquemaDatosExportados = z.looseObject({
  carreras: z.array(
    z.looseObject({
      nombre: z.string(),
      semestres: z.array(
        z.looseObject({
          nombre: z.string(),
          curso_academico: z.string().nullable(),
          asignaturas: z.array(
            z.looseObject({
              id: z.string(),
              repite_de: z.string().nullable(),
              nombre: z.string(),
              codigo: z.string().nullable(),
              evaluacion: esquemaAsignatura,
            }),
          ),
        }),
      ),
    }),
  ),
});
export type DatosExportados = z.infer<typeof esquemaDatosExportados>;

export type Celda = string | number | null;
/** La primera fila son los títulos. */
export type Tabla = Celda[][];

/** La nota como se ve en la app: con los decimales de su escala, sin subirla. */
function truncada(nota: number, { decimales }: Escala): number {
  const factor = 10 ** decimales;
  return Math.floor(nota * factor + EPSILON) / factor;
}

/**
 * El peso de un componente. Con varias formas de evaluar depende de cuál se
 * aplique: solo se sabe si la eligió el alumno.
 */
function pesoDe(
  componente: Componente,
  evaluacion: OpcionesEvaluacion | undefined,
): number | null {
  if (!evaluacion) return componente.peso;
  if (evaluacion.modo !== "elegida") return null;
  const elegida = evaluacion.opciones.find((o) => o.id === evaluacion.elegida);
  return elegida?.pesos[componente.id] ?? 0;
}

/** Dónde está una nota: su bloque y lo que pesa en la asignatura. */
type Bloque = { nombre: string; peso: number | null } | null;

type FilaNota = {
  bloque: Bloque;
  prueba: string;
  peso: number | null;
  nota: number | null;
};

/** Cada nota de una asignatura, en su orden, también los huecos y los bonus. */
function notasDe(asignatura: Asignatura): FilaNota[] {
  const filas: FilaNota[] = [];
  const bonus = (b: Bonus | undefined, bloque: Bloque) => {
    if (b)
      filas.push({
        bloque,
        prueba: b.elemento.nombre,
        peso: null,
        nota: b.elemento.nota,
      });
  };
  const recorrer = (
    componentes: Componente[],
    evaluacion: OpcionesEvaluacion | undefined,
    bloque: Bloque,
  ) => {
    for (const c of componentes) {
      if ("hijos" in c) {
        const peso = pesoDe(c, evaluacion);
        // Un bloque dentro de otro pesa su parte de lo que pesa el de fuera.
        const dentro: Bloque = bloque
          ? {
              nombre: `${bloque.nombre} / ${c.nombre}`,
              peso:
                bloque.peso === null || peso === null
                  ? null
                  : (bloque.peso * peso) / 100,
            }
          : { nombre: c.nombre, peso };
        recorrer(c.hijos, c.evaluacion, dentro);
        bonus(c.bonus, dentro);
      } else {
        filas.push({
          bloque,
          prueba: c.nombre,
          peso: pesoDe(c, evaluacion),
          nota: c.nota,
        });
        bonus(c.bonus, bloque);
      }
    }
  };
  recorrer(asignatura.componentes, asignatura.evaluacion, null);
  bonus(asignatura.bonus, null);
  return filas;
}

/** Lo que se dice de una asignatura en todas las tablas. */
function resumen({ evaluacion }: { evaluacion: Asignatura }): Celda[] {
  const { escala, creditos } = evaluacion;
  const r = calcularAsignatura(evaluacion);
  return [
    creditos ?? null,
    r.valida ? truncada(r.notaActual, escala) : null,
    escala.max,
    r.valida ? ESTADOS[r.estado] : null,
  ];
}

const ESTADOS = {
  aprobada: "Aprobada",
  suspensa: "Suspensa",
  en_curso: "En curso",
} as const;

/** Una media, siempre en 0–10 (ADR-0008), como en «Mi carrera». */
const media = (m: number | null) =>
  m === null ? null : truncada(m, escalasPredefinidas.espana);

/** Una fila por carrera: lo mismo que enseña «Mi carrera». */
export function tablaCarreras({ carreras }: DatosExportados): Tabla {
  return [
    [
      "Carrera",
      "Media ponderada (0-10)",
      "Media básica (0-10)",
      "Media de mejores intentos (0-10)",
      "Media de aprobadas (0-10)",
      "Superadas",
      "Suspendidas",
      "En curso",
      "ECTS conseguidos",
      "ECTS totales",
    ],
    ...carreras.map((c): Celda[] => {
      const e = estadisticasCarrera(
        c.semestres.map((s) => ({
          nombre: s.nombre,
          asignaturas: s.asignaturas.map((a) => ({
            id: a.id,
            repiteDe: a.repite_de,
            nombre: a.nombre,
            codigo: a.codigo,
            asignatura: a.evaluacion,
          })),
        })),
      );
      return [
        c.nombre,
        media(e.mediaPonderada),
        media(e.mediaBasica),
        media(e.mediaMejorIntento),
        media(e.mediaAprobadas),
        e.superadas,
        e.suspendidas,
        e.enCurso,
        e.ectsConseguidos,
        e.ectsTotales,
      ];
    }),
  ];
}

/** Una hoja para leer, no para filtrar: con títulos por medio. */
export type HojaDeLectura = {
  nombre: string;
  tabla: Tabla;
  /** Las filas que son títulos. */
  titulos: number[];
};

/**
 * El expediente de cada carrera: una tabla por semestre, con sus asignaturas
 * y su nota, y al final el resumen de la carrera.
 */
export function expedientes(datos: DatosExportados): HojaDeLectura[] {
  const [cabecera, ...resumenes] = tablaCarreras(datos);
  return datos.carreras.map((c, i) => {
    const tabla: Tabla = [];
    const titulos: number[] = [];
    const titulo = (...fila: Celda[]) => titulos.push(tabla.push(fila) - 1);
    for (const s of c.semestres) {
      titulo([s.nombre, s.curso_academico].filter(Boolean).join(" · "));
      titulo(
        "Asignatura",
        "Código",
        "ECTS",
        "Nota actual",
        "Nota máxima",
        "Estado",
      );
      for (const a of s.asignaturas)
        tabla.push([a.nombre, a.codigo, ...resumen(a)]);
      const e = estadisticasSemestre(s.asignaturas.map((a) => a.evaluacion));
      // La misma media que enseña «Mi carrera» de cada semestre.
      const m = media(e.mediaPonderada ?? e.mediaSimple);
      if (m !== null)
        titulo("Media del semestre", null, e.ectsTotales || null, m, 10);
      tabla.push([]);
    }
    titulo("Resumen de la carrera");
    cabecera!.forEach((nombre, j) => {
      if (j > 0) tabla.push([nombre, resumenes[i]![j]!]);
    });
    return { nombre: c.nombre, tabla, titulos };
  });
}

/** Una fila por semestre, con sus medias y sus créditos. */
export function tablaSemestres({ carreras }: DatosExportados): Tabla {
  return [
    [
      "Carrera",
      "Semestre",
      "Curso",
      "Media ponderada (0-10)",
      "Media básica (0-10)",
      "Asignaturas",
      "Aprobadas",
      "ECTS conseguidos",
      "ECTS totales",
    ],
    ...carreras.flatMap((c) =>
      c.semestres.map((s): Celda[] => {
        const e = estadisticasSemestre(s.asignaturas.map((a) => a.evaluacion));
        return [
          c.nombre,
          s.nombre,
          s.curso_academico,
          media(e.mediaPonderada),
          media(e.mediaSimple),
          e.asignaturas,
          e.aprobadas,
          e.ectsConseguidos,
          e.ectsTotales,
        ];
      }),
    ),
  ];
}

/** Una fila por asignatura, con su nota actual (lo pendiente cuenta 0). */
export function tablaAsignaturas({ carreras }: DatosExportados): Tabla {
  return [
    [
      "Carrera",
      "Semestre",
      "Curso",
      "Asignatura",
      "Código",
      "ECTS",
      "Nota actual",
      "Nota máxima",
      "Estado",
    ],
    ...carreras.flatMap((c) =>
      c.semestres.flatMap((s) =>
        s.asignaturas.map((a): Celda[] => [
          c.nombre,
          s.nombre,
          s.curso_academico,
          a.nombre,
          a.codigo,
          ...resumen(a),
        ]),
      ),
    ),
  ];
}

/** Una fila por nota: cada prueba de cada asignatura. */
export function tablaNotas({ carreras }: DatosExportados): Tabla {
  return [
    [
      "Carrera",
      "Semestre",
      "Curso",
      "Asignatura",
      "Código",
      "Bloque",
      "Peso del bloque (%)",
      "Prueba",
      "Peso (%)",
      "Nota",
      "Nota máxima",
    ],
    ...carreras.flatMap((c) =>
      c.semestres.flatMap((s) =>
        s.asignaturas.flatMap((a) =>
          notasDe(a.evaluacion).map((n): Celda[] => [
            c.nombre,
            s.nombre,
            s.curso_academico,
            a.nombre,
            a.codigo,
            n.bloque?.nombre ?? null,
            n.bloque?.peso ?? null,
            n.prueba,
            n.peso,
            n.nota,
            a.evaluacion.escala.max,
          ]),
        ),
      ),
    ),
  ];
}

export const SEPARADORES = {
  punto_y_coma: ";",
  coma: ",",
  tabulador: "\t",
} as const;
export const DECIMALES = { coma: ",", punto: "." } as const;

export type FormatoCsv = {
  separador: keyof typeof SEPARADORES;
  decimales: keyof typeof DECIMALES;
};

/** La tabla en CSV (RFC 4180), con la marca que Excel necesita para las tildes. */
export function aCsv(tabla: Tabla, formato: FormatoCsv): string {
  const separador = SEPARADORES[formato.separador];
  const celda = (valor: Celda): string => {
    if (valor === null) return "";
    const texto =
      typeof valor === "number"
        ? String(valor).replace(".", DECIMALES[formato.decimales])
        : // Un nombre que empieza así, Excel lo ejecutaría como una fórmula, y
          // puede venir de la plantilla de otra persona. Con ' es solo texto.
          valor.replace(/^[=+\-@\t\r]/, "'$&");
    return texto.includes(separador) || /["\r\n]/.test(texto)
      ? `"${texto.replaceAll('"', '""')}"`
      : texto;
  };
  return (
    "\uFEFF" +
    tabla.map((fila) => fila.map(celda).join(separador) + "\r\n").join("")
  );
}
