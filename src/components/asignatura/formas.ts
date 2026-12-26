import {
  conPesos,
  idsDe,
  type Borrador,
  type CondicionBorrador,
  type FilaBorrador,
  type FormaBorrador,
  type FormasBorrador,
  type ModoFormas,
} from "./borrador";

/*
 * Formas de evaluar en el borrador del editor (issue #35): las pestañas de
 * arriba del editor. Con una sola no hay formas: los pesos son los de las
 * filas. Al añadir la segunda, las dos guardan el peso de todas las filas
 * del árbol, también las de dentro de los bloques, y la asignatura pasa a
 * tener opciones de evaluación (ADR-0013 §7). Funciones puras, como el resto
 * del borrador.
 */

/** Nombres por defecto: la primera es «Continua»; las demás, «Forma N». */
export type NombresFormas = { primera: string; nueva: (n: number) => string };

/** Los pesos de las filas, como los de una forma. */
function pesosDeFilas(filas: FilaBorrador[]): Record<string, string> {
  return Object.fromEntries(
    filas.flatMap((f) => [
      [f.id, f.peso],
      ...Object.entries(pesosDeFilas(f.hijos ?? [])),
    ]),
  );
}

/**
 * Añade una forma que empieza con los pesos de la que está abierta (`desde`).
 * La primera vez crea también la de las filas, «Continua». Devuelve el
 * borrador y el id de la forma nueva, para abrir su pestaña.
 */
export function anadirForma(
  b: Borrador,
  desde: string | undefined,
  nombres: NombresFormas,
  nuevoId: () => string,
): { borrador: Borrador; id: string } {
  const lista: FormaBorrador[] = b.formas?.lista ?? [
    {
      id: nuevoId(),
      nombre: nombres.primera,
      pesos: pesosDeFilas(b.componentes),
      condiciones: [],
    },
  ];
  const origen = lista.find((f) => f.id === desde) ?? lista[0];
  const id = nuevoId();
  const nueva: FormaBorrador = {
    id,
    nombre: nombres.nueva(lista.length + 1),
    pesos: { ...origen?.pesos },
    condiciones: [],
  };
  return {
    borrador: {
      ...b,
      formas: {
        modo: b.formas?.modo ?? "mejor",
        ...b.formas,
        lista: [...lista, nueva],
      },
    },
    id,
  };
}

/**
 * Quita una forma. Si solo queda una, deja de haber formas: sus pesos pasan
 * a las filas.
 */
export function quitarForma(b: Borrador, formaId: string): Borrador {
  if (!b.formas) return b;
  const lista = b.formas.lista.filter((f) => f.id !== formaId);
  const [unica, ...otras] = lista;
  if (unica && otras.length === 0) {
    const sinFormas = { ...b };
    delete sinFormas.formas;
    return {
      ...sinFormas,
      // Sin formas, un peso vacío es un error: lo que no contaba, pesa 0.
      componentes: conPesos(b.componentes, (id) => unica.pesos[id] || "0"),
    };
  }
  return {
    ...b,
    formas: {
      ...b.formas,
      ...(b.formas.elegida === formaId && { elegida: undefined }),
      lista,
    },
  };
}

function conFormas(
  b: Borrador,
  f: (formas: FormasBorrador) => FormasBorrador,
): Borrador {
  return b.formas ? { ...b, formas: f(b.formas) } : b;
}

function enForma(
  b: Borrador,
  formaId: string,
  f: (forma: FormaBorrador) => FormaBorrador,
): Borrador {
  return conFormas(b, (formas) => ({
    ...formas,
    lista: formas.lista.map((forma) =>
      forma.id === formaId ? f(forma) : forma,
    ),
  }));
}

/** Mueve una forma un puesto antes (-1) o después (1), sin salirse. */
export function moverForma(
  b: Borrador,
  formaId: string,
  delta: -1 | 1,
): Borrador {
  return conFormas(b, (formas) => {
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

export function cambiarModo(b: Borrador, modo: ModoFormas): Borrador {
  return conFormas(b, (formas) => ({ ...formas, modo }));
}

export function cambiarForma(
  b: Borrador,
  formaId: string,
  campos: Pick<FormaBorrador, "nombre">,
): Borrador {
  return enForma(b, formaId, (forma) => ({ ...forma, ...campos }));
}

/** El peso de una fila en la forma abierta o, sin formas, el de la fila. */
export function cambiarPeso(
  b: Borrador,
  formaId: string,
  filaId: string,
  peso: string,
): Borrador {
  return enForma(b, formaId, (forma) => ({
    ...forma,
    pesos: { ...forma.pesos, [filaId]: peso },
  }));
}

/** Añade una condición, sobre el primer elemento para empezar. */
export function anadirCondicion(
  b: Borrador,
  formaId: string,
  nuevoId: () => string,
): Borrador {
  const primero = idsDe(b.componentes)[0] ?? "";
  return enForma(b, formaId, (forma) => ({
    ...forma,
    condiciones: [
      ...forma.condiciones,
      { id: nuevoId(), elementoId: primero, nota: "" },
    ],
  }));
}

function enCadaForma(
  b: Borrador,
  f: (forma: FormaBorrador) => FormaBorrador,
): Borrador {
  return conFormas(b, (formas) => ({ ...formas, lista: formas.lista.map(f) }));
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

/**
 * Al quitar una fila, desaparece también de los pesos y las condiciones de
 * las formas (con un bloque, también lo que tenía dentro: `ids`).
 */
export function olvidarFilas(b: Borrador, ids: ReadonlySet<string>): Borrador {
  return enCadaForma(b, (forma) => ({
    ...forma,
    pesos: Object.fromEntries(
      Object.entries(forma.pesos).filter(([id]) => !ids.has(id)),
    ),
    condiciones: forma.condiciones.filter((c) => !ids.has(c.elementoId)),
  }));
}
