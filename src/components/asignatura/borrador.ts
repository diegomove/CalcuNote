import {
  esquemaAsignatura,
  type Asignatura,
  type Componente,
  type Escala,
  type Opcion,
  type OpcionesEvaluacion,
} from "@/domain";

import {
  aAjustes,
  ajustesDesde,
  leerEscala,
  type AjustesBorrador,
} from "./ajustes-borrador";
import {
  aBonus,
  bonusDesde,
  conBonus,
  olvidarEnBonus,
  type BonusBorrador,
} from "./bonus-borrador";
import { olvidarFilas } from "./formas";

/*
 * Borrador del editor de asignatura: el árbol tal como se está escribiendo,
 * con los números como texto ("6,5", o vacío a medias). Solo al guardar se
 * convierte en una Asignatura del dominio, o en una lista de errores por campo.
 * Todas las funciones son puras: devuelven un borrador nuevo.
 */

export type FilaBorrador = {
  id: string;
  nombre: string;
  peso: string;
  minimo: string;
  /** Solo en elementos: la nota se conserva al editar la estructura. */
  nota?: number | null;
  /** Solo en bloques. */
  hijos?: FilaBorrador[];
};

export type Borrador = {
  nombre: string;
  codigo: string;
  componentes: FilaBorrador[];
  /**
   * Formas de evaluar (pestañas del editor), solo si hay dos o más. Con una
   * sola, los pesos son los de las filas y no hay opciones de evaluación.
   */
  formas?: FormasBorrador;
  /** El bonus (ADR-0017), si lo hay. */
  bonus?: BonusBorrador;
  /** Escala, ECTS, objetivo y tope (issue #8). */
  ajustes: AjustesBorrador;
};

/** mejor: la que más nota da; elegida: la que marca el alumno; en_orden: según condiciones. */
export type ModoFormas = OpcionesEvaluacion["modo"];

export type FormasBorrador = {
  modo: ModoFormas;
  /** En modo «elegida»: la que eligió el alumno (se cambia en el panel). */
  elegida?: string | undefined;
  lista: FormaBorrador[];
};

export type FormaBorrador = {
  id: string;
  nombre: string;
  /**
   * Peso de cada fila en esta forma, por id, como texto (vacío = 0): de
   * todas, también las de dentro de los bloques (herencia, ADR-0013 §7).
   */
  pesos: Record<string, string>;
  /** Solo cuentan en modo «en_orden» y si no es la última forma. */
  condiciones: CondicionBorrador[];
};

/** «elemento ≥ nota»: un mínimo de la opción que hace de condición. */
export type CondicionBorrador = {
  id: string;
  elementoId: string;
  nota: string;
};

/**
 * Clave de error: "nombre", "codigo", "<id>.<campo>", "forma.<id>.nombre",
 * "forma.<id>.<filaId>" (el peso de la fila en esa forma) o
 * "condicion.<id>.nota".
 */
export type ErroresBorrador = Record<string, CodigoError>;
export type CodigoError =
  | "vacio"
  | "largo"
  | "numero"
  | "fueraDeEscala"
  | "bloqueVacio"
  | "sinComponentes"
  | "invalida"
  /** Un porcentaje de bonus que no está entre 0 (sin incluir) y 100. */
  | "porcentaje"
  /** Escala personalizada: máximo no mayor que el mínimo. */
  | "escalaMax"
  /** Escala personalizada: aprobado fuera de (mínimo, máximo]. */
  | "escalaAprobado"
  /** Escala personalizada: decimales que no son 0, 1, 2 o 3. */
  | "decimales"
  /** ECTS que no son un número mayor que 0. */
  | "ects"
  /** El servidor no ha podido guardar (no lo produce el borrador). */
  | "guardar";

type ResultadoBorrador =
  | {
      ok: true;
      nombre: string;
      codigo: string | null;
      asignatura: Asignatura;
    }
  | { ok: false; errores: ErroresBorrador };

const elementoVacio = (id: string): FilaBorrador => ({
  id,
  nombre: "",
  peso: "",
  minimo: "",
  nota: null,
});

export function borradorVacio(nuevoId: () => string): Borrador {
  return {
    nombre: "",
    codigo: "",
    componentes: [elementoVacio(nuevoId())],
    ajustes: ajustesDesde(),
  };
}

/** Números con coma decimal, como se escriben en España. */
const aTexto = (n: number | undefined) =>
  n == null ? "" : String(n).replace(".", ",");

export function borradorDesde(
  nombre: string,
  codigo: string | null,
  asignatura: Asignatura,
): Borrador {
  const fila = (c: Componente): FilaBorrador =>
    "hijos" in c
      ? {
          id: c.id,
          nombre: c.nombre,
          peso: aTexto(c.peso),
          minimo: aTexto(c.minimo),
          hijos: c.hijos.map(fila),
        }
      : {
          id: c.id,
          nombre: c.nombre,
          peso: aTexto(c.peso),
          minimo: aTexto(c.minimo),
          nota: c.nota,
        };
  const { evaluacion, componentes } = asignatura;
  const filas = componentes.map(fila);
  const bonus = bonusDesde(asignatura);
  const ajustes = ajustesDesde(asignatura);
  const [unica, ...otras] = evaluacion?.opciones ?? [];
  // Con una sola opción no hay pestañas: sus pesos pasan a las filas.
  if (unica && otras.length === 0) {
    const pesos = pesosDe(componentes, unica);
    return {
      nombre,
      codigo: codigo ?? "",
      componentes: conPesos(filas, (id) => pesos[id] ?? ""),
      ...(bonus && { bonus }),
      ajustes,
    };
  }
  return {
    nombre,
    codigo: codigo ?? "",
    componentes: filas,
    ...(evaluacion && { formas: formasDesde(evaluacion, componentes) }),
    ...(bonus && { bonus }),
    ajustes,
  };
}

/** Las filas con el peso que da `peso` a cada una (a cualquier profundidad). */
export function conPesos(
  filas: FilaBorrador[],
  peso: (id: string) => string,
): FilaBorrador[] {
  return filas.map((f) => ({
    ...f,
    peso: peso(f.id),
    ...(f.hijos && { hijos: conPesos(f.hijos, peso) }),
  }));
}

/**
 * El peso de cada componente con una opción, como texto: en la raíz el de la
 * opción (si no está, 0); más abajo, el de la opción o el del propio
 * componente (herencia).
 */
function pesosDe(
  componentes: Componente[],
  opcion: Opcion,
): Record<string, string> {
  const pesos: Record<string, string> = {};
  const recorrer = (cs: Componente[], raiz: boolean) =>
    cs.forEach((c) => {
      const peso = opcion.pesos[c.id] ?? (raiz ? 0 : c.peso);
      pesos[c.id] = aTexto(peso);
      // Un bloque con opciones propias no hereda: sus hijos, como estén.
      if ("hijos" in c) recorrer(c.hijos, c.evaluacion !== undefined);
    });
  recorrer(componentes, true);
  return pesos;
}

function formasDesde(
  evaluacion: OpcionesEvaluacion,
  componentes: Componente[],
): FormasBorrador {
  const ultima = evaluacion.opciones.at(-1);
  return {
    modo: evaluacion.modo,
    ...(evaluacion.elegida && { elegida: evaluacion.elegida }),
    lista: evaluacion.opciones.map((o) => ({
      id: o.id,
      nombre: o.nombre,
      pesos: pesosDe(componentes, o),
      // Los mínimos de una opción solo se editan como condiciones (ADR-0013).
      condiciones:
        evaluacion.modo === "en_orden" && o !== ultima
          ? Object.entries(o.minimos ?? {}).flatMap(([elementoId, nota]) =>
              nota === null
                ? []
                : [
                    {
                      id: `${o.id}-${elementoId}`,
                      elementoId,
                      nota: aTexto(nota),
                    },
                  ],
            )
          : [],
    })),
  };
}

/** Aplica `f` a cada lista de filas del árbol (la raíz y la de cada bloque). */
function enCadaNivel(
  filas: FilaBorrador[],
  f: (filas: FilaBorrador[], bloqueId: string | null) => FilaBorrador[],
  bloqueId: string | null = null,
): FilaBorrador[] {
  return f(filas, bloqueId).map((fila) =>
    fila.hijos ? { ...fila, hijos: enCadaNivel(fila.hijos, f, fila.id) } : fila,
  );
}

/** Añade un elemento al final de la raíz (bloqueId null) o de un bloque. */
export function anadirElemento(
  b: Borrador,
  bloqueId: string | null,
  nuevoId: () => string,
): Borrador {
  const nuevo = elementoVacio(nuevoId());
  return {
    ...b,
    componentes: enCadaNivel(b.componentes, (filas, nivel) =>
      nivel === bloqueId ? [...filas, nuevo] : filas,
    ),
  };
}

/** Añade un bloque al final de la raíz, con un elemento dentro para empezar. */
export function anadirBloque(b: Borrador, nuevoId: () => string): Borrador {
  const id = nuevoId();
  const bloque: FilaBorrador = {
    id,
    nombre: "",
    peso: "",
    minimo: "",
    hijos: [elementoVacio(nuevoId())],
  };
  return { ...b, componentes: [...b.componentes, bloque] };
}

export function cambiar(
  b: Borrador,
  id: string,
  campos: Partial<Pick<FilaBorrador, "nombre" | "peso" | "minimo">>,
): Borrador {
  return {
    ...b,
    componentes: enCadaNivel(b.componentes, (filas) =>
      filas.map((fila) => (fila.id === id ? { ...fila, ...campos } : fila)),
    ),
  };
}

export function quitar(b: Borrador, id: string): Borrador {
  const quitadas = new Set<string>();
  const componentes = enCadaNivel(b.componentes, (filas) =>
    filas.filter((fila) => {
      if (fila.id !== id) return true;
      idsDe([fila]).forEach((i) => quitadas.add(i));
      return false;
    }),
  );
  return olvidarEnBonus(olvidarFilas({ ...b, componentes }, quitadas));
}

/** "6,5" → 6.5; vacío o no numérico → null. */
function leerNumero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
}

/**
 * Convierte el borrador en una asignatura. Con `original` (al editar) conserva
 * lo que el editor no toca: créditos, objetivo, tope y las opciones propias de
 * los bloques.
 */
export function aAsignatura(
  b: Borrador,
  escalaPorDefecto: Escala,
  original?: Asignatura,
): ResultadoBorrador {
  const errores: ErroresBorrador = {};
  // La escala escrita; si no es válida, sus errores y, para revisar lo
  // demás, la de antes.
  const escala =
    leerEscala(b.ajustes.escala, errores) ??
    original?.escala ??
    escalaPorDefecto;
  const ajustes = aAjustes(b.ajustes, escala, errores);

  const nombre = b.nombre.trim();
  if (nombre === "") errores.nombre = "vacio";
  else if (nombre.length > 120) errores.nombre = "largo";
  const codigo = b.codigo.trim();
  if (codigo.length > 20) errores.codigo = "largo";

  // Opciones de cada bloque en el original, para conservarlas.
  const deBloque = new Map<string, OpcionesEvaluacion>();
  const indexar = (cs: Componente[]) =>
    cs.forEach((c) => {
      if (!("hijos" in c)) return;
      if (c.evaluacion) deBloque.set(c.id, c.evaluacion);
      indexar(c.hijos);
    });
  indexar(original?.componentes ?? []);

  // Con formas, el peso de cada fila lo pone cada forma.
  const pesoEnFormas = b.formas !== undefined;
  const convertir = (fila: FilaBorrador): Componente => {
    const nombreFila = fila.nombre.trim();
    if (nombreFila === "") errores[`${fila.id}.nombre`] = "vacio";
    else if (nombreFila.length > 120) errores[`${fila.id}.nombre`] = "largo";

    const peso = pesoEnFormas ? 0 : leerNumero(fila.peso);
    if (peso == null || peso < 0) errores[`${fila.id}.peso`] = "numero";

    let minimo: number | undefined;
    if (fila.minimo.trim() !== "") {
      const m = leerNumero(fila.minimo);
      if (m == null) errores[`${fila.id}.minimo`] = "numero";
      else if (m < escala.min || m > escala.max)
        errores[`${fila.id}.minimo`] = "fueraDeEscala";
      else minimo = m;
    }

    const comun = {
      id: fila.id,
      nombre: nombreFila,
      peso: peso ?? 0,
      ...(minimo != null && { minimo }),
    };
    if (fila.hijos) {
      if (fila.hijos.length === 0) errores[`${fila.id}.hijos`] = "bloqueVacio";
      const evaluacion = deBloque.get(fila.id);
      return {
        ...comun,
        hijos: fila.hijos.map(convertir),
        ...(evaluacion && { evaluacion }),
      };
    }
    return { ...comun, nota: fila.nota ?? null };
  };

  const componentes = b.componentes.map(convertir);
  if (componentes.length === 0) errores.componentes = "sinComponentes";
  const evaluacion =
    b.formas && aEvaluacion(b.formas, idsDe(b.componentes), escala, errores);
  const bonus = b.bonus && aBonus(b.bonus, escala, errores);
  if (Object.keys(errores).length > 0) return { ok: false, errores };

  // Las opciones de la raíz salen de las formas: sin formas, no hay. Los
  // ajustes salen del borrador: vacíos, no están.
  const sinEvaluacion: Partial<Asignatura> = { ...original };
  delete sinEvaluacion.evaluacion;
  delete sinEvaluacion.creditos;
  delete sinEvaluacion.objetivo;
  delete sinEvaluacion.tope;
  // El bonus sale del borrador: se quita el del original y se pone el nuevo.
  const asignatura = conBonus(
    {
      ...sinEvaluacion,
      escala,
      ...ajustes,
      componentes,
      ...(evaluacion && { evaluacion }),
    },
    bonus,
    b.bonus?.destinoId ?? null,
  );
  // Última barrera: el mismo esquema que usará el servidor.
  if (!esquemaAsignatura.safeParse(asignatura).success) {
    return { ok: false, errores: { general: "invalida" } };
  }
  return { ok: true, nombre, codigo: codigo || null, asignatura };
}

/** Ids de todas las filas, a cualquier profundidad. */
export function idsDe(filas: FilaBorrador[]): string[] {
  return filas.flatMap((f) => [f.id, ...idsDe(f.hijos ?? [])]);
}

/**
 * Las formas como opciones de evaluación de la asignatura, con el peso de
 * cada fila a cualquier profundidad; los errores, por campo.
 */
function aEvaluacion(
  formas: FormasBorrador,
  elementos: string[],
  escala: Escala,
  errores: ErroresBorrador,
): OpcionesEvaluacion {
  const ultima = formas.lista.at(-1);
  const opciones = formas.lista.map((forma) => {
    const nombre = forma.nombre.trim();
    if (nombre === "") errores[`forma.${forma.id}.nombre`] = "vacio";
    else if (nombre.length > 120) errores[`forma.${forma.id}.nombre`] = "largo";

    const pesos: Record<string, number> = {};
    for (const id of elementos) {
      const texto = forma.pesos[id] ?? "";
      if (texto.trim() === "") continue;
      const peso = leerNumero(texto);
      if (peso == null || peso < 0)
        errores[`forma.${forma.id}.${id}`] = "numero";
      else if (peso > 0) pesos[id] = peso;
    }

    // Solo en el modo «según condiciones», y nunca en la última (el «si no»).
    const minimos: Record<string, number> = {};
    if (formas.modo === "en_orden" && forma !== ultima) {
      for (const c of forma.condiciones) {
        const nota = leerNumero(c.nota);
        if (nota == null) errores[`condicion.${c.id}.nota`] = "numero";
        else if (nota < escala.min || nota > escala.max)
          errores[`condicion.${c.id}.nota`] = "fueraDeEscala";
        else
          minimos[c.elementoId] = Math.max(minimos[c.elementoId] ?? nota, nota);
      }
    }
    return {
      id: forma.id,
      nombre,
      pesos,
      ...(Object.keys(minimos).length > 0 && { minimos }),
    };
  });
  const elegida = formas.lista.some((f) => f.id === formas.elegida)
    ? formas.elegida
    : formas.lista[0]?.id;
  return {
    modo: formas.modo,
    ...(formas.modo === "elegida" && { elegida }),
    opciones,
  };
}
