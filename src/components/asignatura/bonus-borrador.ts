import type { Asignatura, Bonus, Componente, Escala } from "@/domain";

import type { Borrador, ErroresBorrador, FilaBorrador } from "./borrador";

/*
 * El bonus en el editor (ADR-0017): uno por asignatura, sobre la nota final o
 * sobre un bloque. Los números van como texto hasta guardar, como en el resto
 * del borrador. Funciones puras.
 */

export type BonusBorrador = {
  /** Id del elemento del bonus: su nota se conserva al editar. */
  elementoId: string;
  nombre: string;
  nota: number | null;
  porcentaje: string;
  /** null = la nota final. */
  bloqueId: string | null;
  condiciones: CondicionBonusBorrador[];
};

/** «componente ≥ nota»; componenteId null = el bloque sin el bonus. */
export type CondicionBonusBorrador = {
  id: string;
  componenteId: string | null;
  nota: string;
};

const aTexto = (n: number) => String(n).replace(".", ",");

/** El bonus de la asignatura o, si no, el del primer bloque que tenga. */
export function bonusDesde(asignatura: Asignatura): BonusBorrador | undefined {
  const desde = (bonus: Bonus, bloqueId: string | null): BonusBorrador => ({
    elementoId: bonus.elemento.id,
    nombre: bonus.elemento.nombre,
    nota: bonus.elemento.nota,
    porcentaje: aTexto(bonus.porcentaje),
    bloqueId,
    condiciones: (bonus.condicion?.todas ?? []).map((c, i) => ({
      id: `${bonus.elemento.id}-${i}`,
      componenteId: c.componenteId,
      nota: aTexto(c.minimo),
    })),
  });
  if (asignatura.bonus) return desde(asignatura.bonus, null);
  const buscar = (cs: Componente[]): BonusBorrador | undefined => {
    for (const c of cs) {
      if (!("hijos" in c)) continue;
      if (c.bonus) return desde(c.bonus, c.id);
      const dentro = buscar(c.hijos);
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
      bloqueId: null,
      condiciones: [],
    },
  };
}

export function quitarBonus(b: Borrador): Borrador {
  const sinBonus = { ...b };
  delete sinBonus.bonus;
  return sinBonus;
}

/** Ids de las filas dentro del bloque (o de todas, con null). */
function idsDentro(filas: FilaBorrador[], bloqueId: string | null): string[] {
  const todos = (fs: FilaBorrador[]): string[] =>
    fs.flatMap((f) => [f.id, ...todos(f.hijos ?? [])]);
  if (bloqueId === null) return todos(filas);
  for (const f of filas) {
    if (f.id === bloqueId) return todos(f.hijos ?? []);
    const dentro = idsDentro(f.hijos ?? [], bloqueId);
    if (dentro.length > 0) return dentro;
  }
  return [];
}

/** Las condiciones solo pueden mirar dentro del bloque: el resto se olvida. */
function sinCondicionesFuera(b: Borrador, bonus: BonusBorrador): Borrador {
  const dentro = new Set(idsDentro(b.componentes, bonus.bloqueId));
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
  campos: Partial<Pick<BonusBorrador, "nombre" | "porcentaje" | "bloqueId">>,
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

/** Tras quitar filas: si era su bloque, a la nota final; y fuera lo de dentro. */
export function olvidarEnBonus(b: Borrador): Borrador {
  if (!b.bonus) return b;
  const existe = (id: string) => idsDentro(b.componentes, null).includes(id);
  const bloqueId =
    b.bonus.bloqueId !== null && existe(b.bonus.bloqueId)
      ? b.bonus.bloqueId
      : null;
  return sinCondicionesFuera(b, { ...b.bonus, bloqueId });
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

/** Pone el bonus en la asignatura o en su bloque (quitando cualquier otro). */
export function conBonus(
  asignatura: Asignatura,
  bonus: Bonus | undefined,
  bloqueId: string | null,
): Asignatura {
  const poner = (cs: Componente[]): Componente[] =>
    cs.map((c) => {
      if (!("hijos" in c)) return c;
      const sinBonus = { ...c, hijos: poner(c.hijos) };
      delete sinBonus.bonus;
      return bonus && c.id === bloqueId ? { ...sinBonus, bonus } : sinBonus;
    });
  const resultado = {
    ...asignatura,
    componentes: poner(asignatura.componentes),
  };
  delete resultado.bonus;
  return bonus && bloqueId === null ? { ...resultado, bonus } : resultado;
}
