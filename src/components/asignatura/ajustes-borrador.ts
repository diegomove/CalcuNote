import {
  convertirNota,
  escalasPredefinidas,
  type Asignatura,
  type Escala,
} from "@/domain";

import type { Borrador, ErroresBorrador, FilaBorrador } from "./borrador";

/*
 * Escala, ECTS, nota objetivo y tope de la asignatura en el editor (issue
 * #8), como texto hasta guardar. La escala es un dato de la asignatura
 * (ADR-0008): viaja con ella, también a la librería. Funciones puras.
 */

export type ClaveEscala = keyof typeof escalasPredefinidas | "personalizada";

export type EscalaBorrador = {
  clave: ClaveEscala;
  min: string;
  max: string;
  aprobado: string;
  decimales: string;
};

export type AjustesBorrador = {
  /** Créditos ECTS; vacío = sin ellos. */
  ects: string;
  /** Vacío = aprobar. */
  objetivo: string;
  /** Vacío = el 90 % del aprobado. */
  tope: string;
  escala: EscalaBorrador;
};

export const CLAVES_ESCALA: ClaveEscala[] = [
  "espana",
  "francia",
  "portugal",
  "sobre100",
  "personalizada",
];

const aTexto = (n: number | undefined) =>
  n == null ? "" : String(n).replace(".", ",");

const leer = (texto: string): number | null => {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
};

function escalaBorrador(escala: Escala, clave?: ClaveEscala): EscalaBorrador {
  const predefinida = (
    Object.entries(escalasPredefinidas) as [ClaveEscala, Escala][]
  ).find(
    ([, e]) =>
      e.min === escala.min &&
      e.max === escala.max &&
      e.aprobado === escala.aprobado &&
      e.decimales === escala.decimales,
  )?.[0];
  return {
    clave: clave ?? predefinida ?? "personalizada",
    min: aTexto(escala.min),
    max: aTexto(escala.max),
    aprobado: aTexto(escala.aprobado),
    decimales: String(escala.decimales),
  };
}

export function ajustesDesde(asignatura?: Asignatura): AjustesBorrador {
  return {
    ects: aTexto(asignatura?.creditos),
    objetivo: aTexto(asignatura?.objetivo),
    tope: aTexto(asignatura?.tope),
    escala: escalaBorrador(asignatura?.escala ?? escalasPredefinidas.espana),
  };
}

/** La escala escrita, si es válida; si no, null y sus errores. */
export function leerEscala(
  e: EscalaBorrador,
  errores: ErroresBorrador = {},
): Escala | null {
  if (e.clave !== "personalizada") return escalasPredefinidas[e.clave];
  const min = leer(e.min);
  const max = leer(e.max);
  const aprobado = leer(e.aprobado);
  const decimales = leer(e.decimales);
  if (min === null) errores["escala.min"] = "numero";
  if (max === null) errores["escala.max"] = "numero";
  else if (min !== null && max <= min) errores["escala.max"] = "escalaMax";
  if (aprobado === null) errores["escala.aprobado"] = "numero";
  else if (min !== null && max !== null && (aprobado <= min || aprobado > max))
    errores["escala.aprobado"] = "escalaAprobado";
  if (
    decimales === null ||
    !Number.isInteger(decimales) ||
    decimales < 0 ||
    decimales > 3
  )
    errores["escala.decimales"] = "decimales";
  if (Object.keys(errores).some((k) => k.startsWith("escala."))) return null;
  return {
    tipo: "numerica_lineal",
    min: min!,
    max: max!,
    aprobado: aprobado!,
    decimales: decimales!,
  };
}

export function cambiarAjuste(
  b: Borrador,
  campo: "ects" | "objetivo" | "tope",
  texto: string,
): Borrador {
  return { ...b, ajustes: { ...b.ajustes, [campo]: texto } };
}

/** Un campo de la escala personalizada: no convierte nada. */
export function cambiarCampoEscala(
  b: Borrador,
  campo: "min" | "max" | "aprobado" | "decimales",
  texto: string,
): Borrador {
  return {
    ...b,
    ajustes: {
      ...b.ajustes,
      escala: { ...b.ajustes.escala, [campo]: texto },
    },
  };
}

/**
 * Elige otra escala. Mínimos, condiciones, objetivo, tope y notas pasan a la
 * nueva en proporción, para que se vean ya convertidos. "personalizada"
 * empieza con los números de la actual (no cambia nada).
 */
export function cambiarEscala(b: Borrador, clave: ClaveEscala): Borrador {
  const de = leerEscala(b.ajustes.escala);
  if (clave === "personalizada") {
    return {
      ...b,
      ajustes: {
        ...b.ajustes,
        escala: { ...b.ajustes.escala, clave },
      },
    };
  }
  const a = escalasPredefinidas[clave];
  const escala = escalaBorrador(a, clave);
  if (!de) return { ...b, ajustes: { ...b.ajustes, escala } };

  const n = (x: number) => convertirNota(x, de, a);
  const texto = (t: string) => {
    const x = leer(t);
    return x === null ? t : aTexto(n(x));
  };
  const filas = (fs: FilaBorrador[]): FilaBorrador[] =>
    fs.map((f) => ({
      ...f,
      minimo: texto(f.minimo),
      ...(f.nota != null && { nota: n(f.nota) }),
      ...(f.hijos && { hijos: filas(f.hijos) }),
    }));
  return {
    ...b,
    componentes: filas(b.componentes),
    ...(b.formas && {
      formas: {
        ...b.formas,
        lista: b.formas.lista.map((forma) => ({
          ...forma,
          condiciones: forma.condiciones.map((c) => ({
            ...c,
            nota: texto(c.nota),
          })),
        })),
      },
    }),
    ...(b.bonus && {
      bonus: {
        ...b.bonus,
        nota: b.bonus.nota === null ? null : n(b.bonus.nota),
        condiciones: b.bonus.condiciones.map((c) => ({
          ...c,
          nota: texto(c.nota),
        })),
      },
    }),
    ajustes: {
      ...b.ajustes,
      objetivo: texto(b.ajustes.objetivo),
      tope: texto(b.ajustes.tope),
      escala,
    },
  };
}

/**
 * Los ajustes en la asignatura, con los errores por campo: "ects",
 * "objetivo", "tope" y "escala.<campo>". `escala` es la ya leída.
 */
export function aAjustes(
  ajustes: AjustesBorrador,
  escala: Escala,
  errores: ErroresBorrador,
): Pick<Asignatura, "creditos" | "objetivo" | "tope"> {
  const resultado: Pick<Asignatura, "creditos" | "objetivo" | "tope"> = {};
  if (ajustes.ects.trim() !== "") {
    const ects = leer(ajustes.ects);
    if (ects === null || ects <= 0) errores.ects = "ects";
    else resultado.creditos = ects;
  }
  for (const campo of ["objetivo", "tope"] as const) {
    if (ajustes[campo].trim() === "") continue;
    const nota = leer(ajustes[campo]);
    if (nota === null) errores[campo] = "numero";
    else if (nota < escala.min || nota > escala.max)
      errores[campo] = "fueraDeEscala";
    else resultado[campo] = nota;
  }
  return resultado;
}
