import type {
  Borrador,
  CondicionBorrador,
  FilaBorrador,
  FormaBorrador,
  FormasBorrador,
  ModoFormas,
} from "./borrador";

/*
 * Formas de evaluar en el borrador del editor (issue #35): las opciones de
 * evaluación (ADR-0013) de la asignatura entera o de un bloque. Cada forma
 * tiene su nombre, el peso de cada elemento de su nivel y, en el modo
 * «depende de una condición», sus condiciones. Funciones puras, como el
 * resto del borrador.
 *
 * El nivel es null para la asignatura entera o el id del bloque. Las formas
 * y las condiciones tienen ids únicos en todo el árbol, así que las
 * operaciones sobre una forma concreta no necesitan saber su nivel.
 */

const formaVacia = (id: string): FormaBorrador => ({
  id,
  nombre: "",
  pesos: {},
  condiciones: [],
});

type Nivel = {
  formas: FormasBorrador | undefined;
  /** Los elementos y bloques del nivel: a los que las formas dan peso. */
  elementos: FilaBorrador[];
  nivel: string | null;
};

/** Copia de `objeto` con `formas` puestas, o sin la clave si no hay. */
function conFormas<T extends { formas?: FormasBorrador }>(
  objeto: T,
  formas: FormasBorrador | undefined,
): T {
  const copia = { ...objeto };
  delete copia.formas;
  return formas ? { ...copia, formas } : copia;
}

/**
 * Recorre la raíz y cada bloque; `f` devuelve las formas nuevas del nivel
 * (undefined: sin formas). Los elementos del nivel no cambian.
 */
function enCadaNivel(
  b: Borrador,
  f: (n: Nivel) => FormasBorrador | undefined,
): Borrador {
  const filas = (lista: FilaBorrador[]): FilaBorrador[] =>
    lista.map((fila) => {
      if (!fila.hijos) return fila;
      const hijos = filas(fila.hijos);
      const formas = f({
        formas: fila.formas,
        elementos: hijos,
        nivel: fila.id,
      });
      return conFormas({ ...fila, hijos }, formas);
    });
  const componentes = filas(b.componentes);
  const formas = f({ formas: b.formas, elementos: componentes, nivel: null });
  return conFormas({ ...b, componentes }, formas);
}

/** Aplica `f` a las formas de un nivel, si las tiene. */
function enNivel(
  b: Borrador,
  nivel: string | null,
  f: (formas: FormasBorrador) => FormasBorrador,
): Borrador {
  return enCadaNivel(b, (n) =>
    n.formas && n.nivel === nivel ? f(n.formas) : n.formas,
  );
}

/** Aplica `f` a la lista de formas que contiene `formaId`, esté donde esté. */
function enLaListaDe(
  b: Borrador,
  formaId: string,
  f: (formas: FormasBorrador, elementos: FilaBorrador[]) => FormasBorrador,
): Borrador {
  return enCadaNivel(b, (n) =>
    n.formas?.lista.some((forma) => forma.id === formaId)
      ? f(n.formas, n.elementos)
      : n.formas,
  );
}

function enForma(
  b: Borrador,
  formaId: string,
  f: (forma: FormaBorrador, elementos: FilaBorrador[]) => FormaBorrador,
): Borrador {
  return enLaListaDe(b, formaId, (formas, elementos) => ({
    ...formas,
    lista: formas.lista.map((forma) =>
      forma.id === formaId ? f(forma, elementos) : forma,
    ),
  }));
}

/**
 * Empieza a usar formas en un nivel: la primera copia los pesos que ya
 * tenían sus elementos y la segunda empieza vacía, para la alternativa.
 */
export function activarFormas(
  b: Borrador,
  nivel: string | null,
  nuevoId: () => string,
): Borrador {
  return enCadaNivel(b, (n) => {
    if (n.nivel !== nivel || n.formas) return n.formas;
    const pesos = Object.fromEntries(
      n.elementos
        .filter((c) => c.peso.trim() !== "")
        .map((c) => [c.id, c.peso]),
    );
    return {
      modo: "mejor",
      lista: [{ ...formaVacia(nuevoId()), pesos }, formaVacia(nuevoId())],
    };
  });
}

/** Deja de usar formas en un nivel: sus elementos recuperan los pesos de la primera. */
export function desactivarFormas(b: Borrador, nivel: string | null): Borrador {
  let primera: FormaBorrador | undefined;
  const sinFormas = enCadaNivel(b, (n) => {
    if (n.nivel !== nivel) return n.formas;
    primera = n.formas?.lista[0];
    return undefined;
  });
  const conPesos = (filas: FilaBorrador[]) =>
    filas.map((c) => ({ ...c, peso: primera?.pesos[c.id] ?? "" }));
  if (nivel === null) {
    return { ...sinFormas, componentes: conPesos(sinFormas.componentes) };
  }
  const recorrer = (filas: FilaBorrador[]): FilaBorrador[] =>
    filas.map((fila) =>
      !fila.hijos
        ? fila
        : {
            ...fila,
            hijos:
              fila.id === nivel ? conPesos(fila.hijos) : recorrer(fila.hijos),
          },
    );
  return { ...sinFormas, componentes: recorrer(sinFormas.componentes) };
}

export function anadirForma(
  b: Borrador,
  nivel: string | null,
  nuevoId: () => string,
): Borrador {
  return enNivel(b, nivel, (formas) => ({
    ...formas,
    lista: [...formas.lista, formaVacia(nuevoId())],
  }));
}

/** Quita una forma; siempre queda al menos una. */
export function quitarForma(b: Borrador, formaId: string): Borrador {
  return enLaListaDe(b, formaId, (formas) => {
    if (formas.lista.length <= 1) return formas;
    return {
      ...formas,
      ...(formas.elegida === formaId && { elegida: undefined }),
      lista: formas.lista.filter((f) => f.id !== formaId),
    };
  });
}

/** Mueve una forma un puesto antes (-1) o después (1), sin salirse. */
export function moverForma(
  b: Borrador,
  formaId: string,
  delta: -1 | 1,
): Borrador {
  return enLaListaDe(b, formaId, (formas) => {
    const lista = [...formas.lista];
    const i = lista.findIndex((f) => f.id === formaId);
    const j = i + delta;
    const [a, c] = [lista[i], lista[j]];
    if (!a || !c) return formas;
    lista[i] = c;
    lista[j] = a;
    return { ...formas, lista };
  });
}

export function cambiarModo(
  b: Borrador,
  nivel: string | null,
  modo: ModoFormas,
): Borrador {
  return enNivel(b, nivel, (formas) => ({ ...formas, modo }));
}

export function cambiarForma(
  b: Borrador,
  formaId: string,
  campos: Pick<FormaBorrador, "nombre">,
): Borrador {
  return enForma(b, formaId, (forma) => ({ ...forma, ...campos }));
}

export function cambiarPeso(
  b: Borrador,
  formaId: string,
  elementoId: string,
  peso: string,
): Borrador {
  return enForma(b, formaId, (forma) => ({
    ...forma,
    pesos: { ...forma.pesos, [elementoId]: peso },
  }));
}

/** Añade una condición, sobre el primer elemento del nivel para empezar. */
export function anadirCondicion(
  b: Borrador,
  formaId: string,
  nuevoId: () => string,
): Borrador {
  return enForma(b, formaId, (forma, elementos) => ({
    ...forma,
    condiciones: [
      ...forma.condiciones,
      { id: nuevoId(), elementoId: elementos[0]?.id ?? "", nota: "" },
    ],
  }));
}

/** Aplica `f` a las condiciones de cada forma de cada nivel. */
function enCadaForma(
  b: Borrador,
  f: (forma: FormaBorrador) => FormaBorrador,
): Borrador {
  return enCadaNivel(
    b,
    (n) => n.formas && { ...n.formas, lista: n.formas.lista.map(f) },
  );
}

export function cambiarCondicion(
  b: Borrador,
  condicionId: string,
  campos: Partial<Pick<CondicionBorrador, "elementoId" | "nota">>,
): Borrador {
  return enCadaForma(b, (forma) => ({
    ...forma,
    condiciones: forma.condiciones.map((c) =>
      c.id === condicionId ? { ...c, ...campos } : c,
    ),
  }));
}

export function quitarCondicion(b: Borrador, condicionId: string): Borrador {
  return enCadaForma(b, (forma) => ({
    ...forma,
    condiciones: forma.condiciones.filter((c) => c.id !== condicionId),
  }));
}

/** Al quitar un elemento, desaparece también de los pesos y las condiciones. */
export function olvidarElemento(b: Borrador, elementoId: string): Borrador {
  return enCadaForma(b, (forma) => ({
    ...forma,
    pesos: Object.fromEntries(
      Object.entries(forma.pesos).filter(([id]) => id !== elementoId),
    ),
    condiciones: forma.condiciones.filter((c) => c.elementoId !== elementoId),
  }));
}
