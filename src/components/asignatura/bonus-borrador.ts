import type { Asignatura, Bonus, Componente, Escala } from "@/domain";

import type { Borrador, ErroresBorrador, FilaBorrador } from "./borrador";

/*
 * El bonus en el editor (ADR-0017): uno por asignatura, sobre la nota final,
 * un bloque o una hoja. Los números van como texto hasta guardar, como en el resto
 * del borrador. Funciones puras.
 */

export type BonusBorrador = {
  /** Id del elemento del bonus: su nota se conserva al editar. */
  elementoId: string;
  nombre: string;
  nota: number | null;
  porcentaje: string;
  /** Lo que multiplica: un bloque o una hoja; null = la nota final. */
  destinoId: string | null;
  condiciones: CondicionBonusBorrador[];
};

/** «componente ≥ nota»; componenteId null = el bloque sin el bonus. */
export type CondicionBonusBorrador = {
  id: string;
  componenteId: string | null;
  nota: string;
};

const aTexto = (n: number) => String(n).replace(".", ",");

/** El bonus de la asignatura o, si no, el del primer componente que tenga. */
export function bonusDesde(asignatura: Asignatura): BonusBorrador | undefined {
  const desde = (bonus: Bonus, destinoId: string | null): BonusBorrador => ({
    elementoId: bonus.elemento.id,
    nombre: bonus.elemento.nombre,
    nota: bonus.elemento.nota,
    porcentaje: aTexto(bonus.porcentaje),
    destinoId,
    condiciones: (bonus.condicion?.todas ?? []).map((c, i) => ({
      id: `${bonus.elemento.id}-${i}`,
      componenteId: c.componenteId,
      nota: aTexto(c.minimo),
    })),
  });
  if (asignatura.bonus) return desde(asignatura.bonus, null);
  const buscar = (cs: Componente[]): BonusBorrador | undefined => {
    for (const c of cs) {
      if (c.bonus) return desde(c.bonus, c.id);
      const dentro = "hijos" in c ? buscar(c.hijos) : undefined;
      if (dentro) return dentro;
    }
    return undefined;
  };
  return buscar(asignatura.componentes);
}

export function anadirBonus(b: Borrador, nuevoId: () => string): Borrador {
  return {
    ...b,
    bonus: {
      elementoId: nuevoId(),
      nombre: "",
      nota: null,
      porcentaje: "10",
      destinoId: null,
      condiciones: [],
    },
  };
}

export function quitarBonus(b: Borrador): Borrador {
  const sinBonus = { ...b };
  delete sinBonus.bonus;
  return sinBonus;
}

/** Ids de las filas dentro del destino (de todas, con null; ninguna en una hoja). */
function idsDentro(filas: FilaBorrador[], destinoId: string | null): string[] {
  const todos = (fs: FilaBorrador[]): string[] =>
    fs.flatMap((f) => [f.id, ...todos(f.hijos ?? [])]);
  if (destinoId === null) return todos(filas);
  for (const f of filas) {
    if (f.id === destinoId) return todos(f.hijos ?? []);
    const dentro = idsDentro(f.hijos ?? [], destinoId);
    if (dentro.length > 0) return dentro;
  }
  return [];
}

/** Las condiciones solo pueden mirar dentro del destino: el resto se olvida. */
function sinCondicionesFuera(b: Borrador, bonus: BonusBorrador): Borrador {
  const dentro = new Set(idsDentro(b.componentes, bonus.destinoId));
  return {
    ...b,
    bonus: {
      ...bonus,
      condiciones: bonus.condiciones.filter(
        (c) => c.componenteId === null || dentro.has(c.componenteId),
      ),
    },
  };
}

export function cambiarBonus(
  b: Borrador,
  campos: Partial<Pick<BonusBorrador, "nombre" | "porcentaje" | "destinoId">>,
): Borrador {
  if (!b.bonus) return b;
  return sinCondicionesFuera(b, { ...b.bonus, ...campos });
}

export function anadirCondicionBonus(
  b: Borrador,
  nuevoId: () => string,
): Borrador {
  if (!b.bonus) return b;
  const condicion = { id: nuevoId(), componenteId: null, nota: "" };
  return {
    ...b,
    bonus: { ...b.bonus, condiciones: [...b.bonus.condiciones, condicion] },
  };
}

export function cambiarCondicionBonus(
  b: Borrador,
  id: string,
  campos: Partial<Omit<CondicionBonusBorrador, "id">>,
): Borrador {
  if (!b.bonus) return b;
  return {
    ...b,
    bonus: {
      ...b.bonus,
      condiciones: b.bonus.condiciones.map((c) =>
        c.id === id ? { ...c, ...campos } : c,
      ),
    },
  };
}

export function quitarCondicionBonus(b: Borrador, id: string): Borrador {
  if (!b.bonus) return b;
  return {
    ...b,
    bonus: {
      ...b.bonus,
      condiciones: b.bonus.condiciones.filter((c) => c.id !== id),
    },
  };
}

/** Tras quitar filas: si era su destino, a la nota final; y fuera lo de dentro. */
export function olvidarEnBonus(b: Borrador): Borrador {
  if (!b.bonus) return b;
  const existe = (id: string) => idsDentro(b.componentes, null).includes(id);
  const destinoId =
    b.bonus.destinoId !== null && existe(b.bonus.destinoId)
      ? b.bonus.destinoId
      : null;
  return sinCondicionesFuera(b, { ...b.bonus, destinoId });
}

const leer = (texto: string): number | null => {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : null;
};

/**
 * El bonus del borrador en el dominio, con los errores por campo:
 * "bonus.nombre", "bonus.porcentaje" y "bonus.condicion.<id>".
 */
export function aBonus(
  bonus: BonusBorrador,
  escala: Escala,
  errores: ErroresBorrador,
): Bonus {
  const nombre = bonus.nombre.trim();
  if (nombre === "") errores["bonus.nombre"] = "vacio";
  else if (nombre.length > 120) errores["bonus.nombre"] = "largo";
  const porcentaje = leer(bonus.porcentaje);
  if (porcentaje === null || porcentaje <= 0 || porcentaje > 100)
    errores["bonus.porcentaje"] = "porcentaje";
  const todas = bonus.condiciones.flatMap((c) => {
    const minimo = leer(c.nota);
    if (minimo === null) errores[`bonus.condicion.${c.id}`] = "numero";
    else if (minimo < escala.min || minimo > escala.max)
      errores[`bonus.condicion.${c.id}`] = "fueraDeEscala";
    else return [{ componenteId: c.componenteId, minimo }];
    return [];
  });
  return {
    elemento: { id: bonus.elementoId, nombre, nota: bonus.nota },
    porcentaje: porcentaje ?? 0,
    ...(todas.length > 0 && { condicion: { todas } }),
  };
}

/** Pone el bonus en la asignatura o en su destino (quitando cualquier otro). */
export function conBonus(
  asignatura: Asignatura,
  bonus: Bonus | undefined,
  destinoId: string | null,
): Asignatura {
  const poner = (cs: Componente[]): Componente[] =>
    cs.map((c) => {
      const sinBonus: Componente =
        "hijos" in c ? { ...c, hijos: poner(c.hijos) } : { ...c };
      delete sinBonus.bonus;
      return bonus && c.id === destinoId ? { ...sinBonus, bonus } : sinBonus;
    });
  const resultado = {
    ...asignatura,
    componentes: poner(asignatura.componentes),
  };
  delete resultado.bonus;
  return bonus && destinoId === null ? { ...resultado, bonus } : resultado;
}
