import { calcularAsignatura } from "./calculo";
import type { Asignatura, Bonus, Componente } from "./tipos";

/**
 * La asignatura para volver a cursarla (issue #43): la misma estructura
 * (pesos, mínimos, formas de evaluar, bonus, escala, ECTS, objetivo) con
 * todas las notas en blanco, también las de los bonus. La forma elegida se
 * conserva: el esquema la exige en el modo «elegida» y se puede cambiar.
 */
export function vaciarNotas(asignatura: Asignatura): Asignatura {
  const bonus = (b: Bonus): Bonus => ({
    ...b,
    elemento: { ...b.elemento, nota: null },
  });
  const componente = (c: Componente): Componente => {
    const conBonus = c.bonus ? { ...c, bonus: bonus(c.bonus) } : c;
    return "hijos" in conBonus
      ? { ...conBonus, hijos: conBonus.hijos.map(componente) }
      : { ...conBonus, nota: null };
  };
  return {
    ...asignatura,
    ...(asignatura.bonus ? { bonus: bonus(asignatura.bonus) } : {}),
    componentes: asignatura.componentes.map(componente),
  };
}

/**
 * Lo que se ofrece traer de un semestre al siguiente (issue #43): todo lo
 * que no está aprobado. Las suspensas (ya no pueden aprobar) salen marcadas;
 * las que siguen en curso, sin marcar, por si se suspendieron sin apuntar la
 * última nota.
 */
export function sinAprobar(
  asignaturas: { id: string; nombre: string; asignatura: Asignatura }[],
): { id: string; nombre: string; suspensa: boolean }[] {
  return asignaturas.flatMap(({ id, nombre, asignatura }) => {
    const r = calcularAsignatura(asignatura);
    if (r.valida && r.estado === "aprobada") return [];
    return [{ id, nombre, suspensa: r.valida && r.estado === "suspensa" }];
  });
}

/**
 * Lo que identifica la estructura de una asignatura, sin lo que cambia el
 * panel (notas y forma elegida): si dos firmas coinciden, nadie ha tocado
 * su evaluación, nombre ni código (issue #10). Con las claves ordenadas, para
 * que no dependa del orden en que llegan del JSON.
 */
export function firmaEstructura(
  nombre: string,
  codigo: string | null,
  asignatura: Asignatura,
): string {
  const ordenado = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(ordenado)
      : v !== null && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v)
              .filter(([k, x]) => k !== "elegida" && x !== undefined)
              .sort(([a], [b]) => (a < b ? -1 : 1))
              .map(([k, x]) => [k, ordenado(x)]),
          )
        : v;
  return JSON.stringify(
    ordenado({ nombre, codigo, estructura: vaciarNotas(asignatura) }),
  );
}
