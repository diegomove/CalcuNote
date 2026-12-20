import {
  esquemaAsignatura,
  type Asignatura,
  type Componente,
  type Escala,
} from "@/domain";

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
};

/** Clave de error: "nombre", "codigo" o "<id>.<campo>". */
export type ErroresBorrador = Record<string, CodigoError>;
export type CodigoError =
  | "vacio"
  | "largo"
  | "numero"
  | "fueraDeEscala"
  | "bloqueVacio"
  | "sinComponentes"
  | "invalida"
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
  return { nombre: "", codigo: "", componentes: [elementoVacio(nuevoId())] };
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
  return {
    nombre,
    codigo: codigo ?? "",
    componentes: asignatura.componentes.map(fila),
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
  return {
    ...b,
    componentes: enCadaNivel(b.componentes, (filas) =>
      filas.filter((fila) => fila.id !== id),
    ),
  };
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
 * lo que el editor no toca: créditos, objetivo, tope y opciones de evaluación.
 */
export function aAsignatura(
  b: Borrador,
  escala: Escala,
  original?: Asignatura,
): ResultadoBorrador {
  const errores: ErroresBorrador = {};

  const nombre = b.nombre.trim();
  if (nombre === "") errores.nombre = "vacio";
  else if (nombre.length > 120) errores.nombre = "largo";
  const codigo = b.codigo.trim();
  if (codigo.length > 20) errores.codigo = "largo";

  // Opciones de evaluación de cada bloque en el original, para conservarlas.
  const evaluacionDe = new Map<string, Componente>();
  const indexar = (cs: Componente[]) =>
    cs.forEach((c) => {
      evaluacionDe.set(c.id, c);
      if ("hijos" in c) indexar(c.hijos);
    });
  indexar(original?.componentes ?? []);

  const convertir = (fila: FilaBorrador): Componente => {
    const nombreFila = fila.nombre.trim();
    if (nombreFila === "") errores[`${fila.id}.nombre`] = "vacio";
    else if (nombreFila.length > 120) errores[`${fila.id}.nombre`] = "largo";

    const peso = leerNumero(fila.peso);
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
      const anterior = evaluacionDe.get(fila.id);
      return {
        ...comun,
        hijos: fila.hijos.map(convertir),
        ...(anterior &&
          "hijos" in anterior &&
          anterior.evaluacion && { evaluacion: anterior.evaluacion }),
      };
    }
    return { ...comun, nota: fila.nota ?? null };
  };

  const componentes = b.componentes.map(convertir);
  if (componentes.length === 0) errores.componentes = "sinComponentes";
  if (Object.keys(errores).length > 0) return { ok: false, errores };

  const asignatura: Asignatura = {
    ...original,
    escala: original?.escala ?? escala,
    componentes,
  };
  // Última barrera: el mismo esquema que usará el servidor.
  if (!esquemaAsignatura.safeParse(asignatura).success) {
    return { ok: false, errores: { general: "invalida" } };
  }
  return { ok: true, nombre, codigo: codigo || null, asignatura };
}
