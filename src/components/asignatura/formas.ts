import type {
  Borrador,
  CondicionBorrador,
  FormaBorrador,
  FormasBorrador,
  ModoFormas,
} from "./borrador";

/*
 * Formas de evaluar en el borrador del editor (issue #35): las opciones de
 * evaluación de la asignatura entera (ADR-0013). Cada forma tiene su nombre,
 * el peso de cada elemento de la raíz y, en el modo «depende de una
 * condición», sus condiciones. Funciones puras, como el resto del borrador.
 */

const formaVacia = (id: string): FormaBorrador => ({
  id,
  nombre: "",
  pesos: {},
  condiciones: [],
});

/** Aplica `f` a las formas, si las hay. */
function conFormas(
  b: Borrador,
  f: (formas: FormasBorrador) => FormasBorrador,
): Borrador {
  return b.formas ? { ...b, formas: f(b.formas) } : b;
}

function conForma(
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

/**
 * Empieza a usar formas: la primera copia los pesos que ya tenían los
 * elementos y la segunda empieza vacía, para escribir la alternativa.
 */
export function activarFormas(b: Borrador, nuevoId: () => string): Borrador {
  const pesos = Object.fromEntries(
    b.componentes
      .filter((c) => c.peso.trim() !== "")
      .map((c) => [c.id, c.peso]),
  );
  return {
    ...b,
    formas: {
      modo: "mejor",
      lista: [{ ...formaVacia(nuevoId()), pesos }, formaVacia(nuevoId())],
    },
  };
}

/** Deja de usar formas: los elementos recuperan los pesos de la primera. */
export function desactivarFormas(b: Borrador): Borrador {
  const primera = b.formas?.lista[0];
  return {
    nombre: b.nombre,
    codigo: b.codigo,
    componentes: b.componentes.map((c) => ({
      ...c,
      peso: primera?.pesos[c.id] ?? "",
    })),
  };
}

export function anadirForma(b: Borrador, nuevoId: () => string): Borrador {
  return conFormas(b, (formas) => ({
    ...formas,
    lista: [...formas.lista, formaVacia(nuevoId())],
  }));
}

/** Quita una forma; siempre queda al menos una. */
export function quitarForma(b: Borrador, formaId: string): Borrador {
  return conFormas(b, (formas) => {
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
  return conForma(b, formaId, (forma) => ({ ...forma, ...campos }));
}

export function cambiarPeso(
  b: Borrador,
  formaId: string,
  elementoId: string,
  peso: string,
): Borrador {
  return conForma(b, formaId, (forma) => ({
    ...forma,
    pesos: { ...forma.pesos, [elementoId]: peso },
  }));
}

/** Añade una condición, sobre el primer elemento para empezar. */
export function anadirCondicion(
  b: Borrador,
  formaId: string,
  nuevoId: () => string,
): Borrador {
  const elementoId = b.componentes[0]?.id ?? "";
  return conForma(b, formaId, (forma) => ({
    ...forma,
    condiciones: [
      ...forma.condiciones,
      { id: nuevoId(), elementoId, nota: "" },
    ],
  }));
}

function enCadaCondicion(
  b: Borrador,
  f: (condiciones: CondicionBorrador[]) => CondicionBorrador[],
): Borrador {
  return conFormas(b, (formas) => ({
    ...formas,
    lista: formas.lista.map((forma) => ({
      ...forma,
      condiciones: f(forma.condiciones),
    })),
  }));
}

export function cambiarCondicion(
  b: Borrador,
  condicionId: string,
  campos: Partial<Pick<CondicionBorrador, "elementoId" | "nota">>,
): Borrador {
  return enCadaCondicion(b, (cs) =>
    cs.map((c) => (c.id === condicionId ? { ...c, ...campos } : c)),
  );
}

export function quitarCondicion(b: Borrador, condicionId: string): Borrador {
  return enCadaCondicion(b, (cs) => cs.filter((c) => c.id !== condicionId));
}

/** Al quitar un elemento, desaparece también de los pesos y las condiciones. */
export function olvidarElemento(b: Borrador, elementoId: string): Borrador {
  return conFormas(b, (formas) => ({
    ...formas,
    lista: formas.lista.map((forma) => {
      const pesos = Object.fromEntries(
        Object.entries(forma.pesos).filter(([id]) => id !== elementoId),
      );
      return {
        ...forma,
        pesos,
        condiciones: forma.condiciones.filter(
          (c) => c.elementoId !== elementoId,
        ),
      };
    }),
  }));
}
