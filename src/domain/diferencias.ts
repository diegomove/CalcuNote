import type {
  Asignatura,
  Bonus,
  Componente,
  Opcion,
  OpcionesEvaluacion,
} from "./tipos";

/**
 * Un cambio entre dos versiones de una evaluación (issue #67). El texto lo
 * pone la interfaz. `elemento` null = la asignatura entera; `forma`, la forma
 * de evaluar en la que cambia. Un valor null = no lo tiene.
 */
export type Diferencia = {
  elemento: string | null;
  forma?: string;
} & (
  | { tipo: "anadido" | "quitado" }
  | { tipo: "formaAnadida" | "formaQuitada"; forma: string }
  | {
      tipo: "nombre" | "nombreForma" | "bloque";
      antes: string | null;
      despues: string | null;
    }
  | {
      tipo:
        | "peso"
        | "minimo"
        | "tope"
        | "creditos"
        | "escalaMin"
        | "escalaMax"
        | "escalaAprobado"
        | "escalaDecimales";
      antes: number | null;
      despues: number | null;
    }
  | {
      tipo: "bonus";
      antes: { nombre: string; porcentaje: number } | null;
      despues: { nombre: string; porcentaje: number } | null;
    }
  | {
      tipo: "modo";
      antes: OpcionesEvaluacion["modo"] | null;
      despues: OpcionesEvaluacion["modo"] | null;
    }
  /** Cambian las condiciones de un bonus, o el orden de los elementos o de las formas. */
  | { tipo: "condicionBonus" | "orden" | "ordenFormas" }
);

/** Un nivel del árbol: la raíz (id null) o un bloque. */
type Nivel = {
  id: string | null;
  nombre: string | null;
  hijos: Componente[];
  evaluacion: OpcionesEvaluacion | undefined;
};
type Situado = { componente: Componente; padre: Nivel };

function recorrer(asignatura: Asignatura) {
  const componentes = new Map<string, Situado>();
  const raiz: Nivel = {
    id: null,
    nombre: null,
    hijos: asignatura.componentes,
    evaluacion: asignatura.evaluacion,
  };
  const niveles = new Map<string | null, Nivel>([[null, raiz]]);
  const visitar = (padre: Nivel) => {
    for (const componente of padre.hijos) {
      componentes.set(componente.id, { componente, padre });
      if ("hijos" in componente) {
        const nivel = {
          id: componente.id,
          nombre: componente.nombre,
          hijos: componente.hijos,
          evaluacion: componente.evaluacion,
        };
        niveles.set(componente.id, nivel);
        visitar(nivel);
      }
    }
  };
  visitar(raiz);
  return { componentes, niveles };
}

/** Si los que están en las dos listas van en distinto orden. */
function cambiaElOrden(antes: string[], despues: string[]): boolean {
  const comunes = antes.filter((id) => despues.includes(id));
  return despues
    .filter((id) => antes.includes(id))
    .some((id, i) => id !== comunes[i]);
}

function deBonus(
  elemento: string | null,
  antes: Bonus | undefined,
  despues: Bonus | undefined,
): Diferencia[] {
  const resumen = (b: Bonus | undefined) =>
    b ? { nombre: b.elemento.nombre, porcentaje: b.porcentaje } : null;
  const [a, d] = [resumen(antes), resumen(despues)];
  if (a?.nombre !== d?.nombre || a?.porcentaje !== d?.porcentaje)
    return [{ tipo: "bonus", elemento, antes: a, despues: d }];
  const condiciones = (b: Bonus | undefined) =>
    JSON.stringify(b?.condicion?.todas.map((c) => [c.componenteId, c.minimo]));
  return condiciones(antes) === condiciones(despues)
    ? []
    : [{ tipo: "condicionBonus", elemento }];
}

/**
 * Qué cambia de una evaluación a otra. Los componentes y las formas se
 * reconocen por su id, que se conserva al copiar una plantilla (ADR-0005): un
 * cambio de nombre no es quitar uno y añadir otro. No mira las notas, el
 * objetivo ni la forma elegida, que no se publican.
 */
export function diferencias(
  antes: Asignatura,
  despues: Asignatura,
): Diferencia[] {
  const a = recorrer(antes);
  const d = recorrer(despues);
  const cambios: Diferencia[] = [];
  const nombreDe = (id: string) =>
    (d.componentes.get(id) ?? a.componentes.get(id))?.componente.nombre ?? "";

  const numeros = [
    ["escalaMin", antes.escala.min, despues.escala.min],
    ["escalaMax", antes.escala.max, despues.escala.max],
    ["escalaAprobado", antes.escala.aprobado, despues.escala.aprobado],
    ["escalaDecimales", antes.escala.decimales, despues.escala.decimales],
    ["creditos", antes.creditos ?? null, despues.creditos ?? null],
    ["tope", antes.tope ?? null, despues.tope ?? null],
  ] as const;
  for (const [tipo, x, y] of numeros)
    if (x !== y) cambios.push({ tipo, elemento: null, antes: x, despues: y });

  for (const [id, { componente }] of a.componentes)
    if (!d.componentes.has(id))
      cambios.push({ tipo: "quitado", elemento: componente.nombre });

  for (const [id, { componente: c, padre }] of d.componentes) {
    const previo = a.componentes.get(id);
    const elemento = c.nombre;
    if (!previo) {
      cambios.push({ tipo: "anadido", elemento });
      // Con formas de evaluar, su peso sale en cada una.
      if (!padre.evaluacion)
        cambios.push({ tipo: "peso", elemento, antes: null, despues: c.peso });
      if (c.minimo !== undefined)
        cambios.push({
          tipo: "minimo",
          elemento,
          antes: null,
          despues: c.minimo,
        });
      cambios.push(...deBonus(elemento, undefined, c.bonus));
      continue;
    }
    const p = previo.componente;
    if (p.nombre !== c.nombre)
      cambios.push({
        tipo: "nombre",
        elemento,
        antes: p.nombre,
        despues: c.nombre,
      });
    if (previo.padre.id !== padre.id)
      cambios.push({
        tipo: "bloque",
        elemento,
        antes: previo.padre.nombre,
        despues: padre.nombre,
      });
    // El peso propio no se usa si el nivel tiene formas de evaluar.
    const peso = (x: Componente, n: Nivel) => (n.evaluacion ? null : x.peso);
    const [pa, pd] = [peso(p, previo.padre), peso(c, padre)];
    if (pa !== pd)
      cambios.push({ tipo: "peso", elemento, antes: pa, despues: pd });
    const [ma, md] = [p.minimo ?? null, c.minimo ?? null];
    if (ma !== md)
      cambios.push({ tipo: "minimo", elemento, antes: ma, despues: md });
    cambios.push(...deBonus(elemento, p.bonus, c.bonus));
  }
  cambios.push(...deBonus(null, antes.bonus, despues.bonus));

  for (const [id, nivel] of d.niveles) {
    const previo = a.niveles.get(id);
    const elemento = nivel.nombre;
    if (
      previo &&
      cambiaElOrden(
        previo.hijos.map((h) => h.id),
        nivel.hijos.map((h) => h.id),
      )
    )
      cambios.push({ tipo: "orden", elemento });
    cambios.push(
      ...deFormas(elemento, previo?.evaluacion, nivel.evaluacion, nombreDe),
    );
  }
  return cambios;
}

function deFormas(
  elemento: string | null,
  antes: OpcionesEvaluacion | undefined,
  despues: OpcionesEvaluacion | undefined,
  nombreDe: (id: string) => string,
): Diferencia[] {
  const cambios: Diferencia[] = [];
  const [va, vd] = [antes?.opciones ?? [], despues?.opciones ?? []];
  if (antes?.modo !== despues?.modo)
    cambios.push({
      tipo: "modo",
      elemento,
      antes: antes?.modo ?? null,
      despues: despues?.modo ?? null,
    });
  for (const o of va)
    if (!vd.some((x) => x.id === o.id))
      cambios.push({ tipo: "formaQuitada", elemento, forma: o.nombre });
  for (const o of vd) {
    const previa = va.find((x) => x.id === o.id);
    if (!previa)
      cambios.push({ tipo: "formaAnadida", elemento, forma: o.nombre });
    else if (previa.nombre !== o.nombre)
      cambios.push({
        tipo: "nombreForma",
        elemento,
        forma: o.nombre,
        antes: previa.nombre,
        despues: o.nombre,
      });
    cambios.push(...deForma(previa, o, nombreDe));
  }
  if (
    cambiaElOrden(
      va.map((o) => o.id),
      vd.map((o) => o.id),
    )
  )
    cambios.push({ tipo: "ordenFormas", elemento });
  return cambios;
}

/** Los pesos y los mínimos que fija una forma de evaluar. */
function deForma(
  antes: Opcion | undefined,
  despues: Opcion,
  nombreDe: (id: string) => string,
): Diferencia[] {
  const forma = despues.nombre;
  return (["pesos", "minimos"] as const).flatMap((campo) => {
    const [a, d] = [antes?.[campo] ?? {}, despues[campo] ?? {}];
    const ids = new Set([...Object.keys(a), ...Object.keys(d)]);
    return [...ids].flatMap((id): Diferencia[] => {
      // Aquí, no estar y ser null no es lo mismo: null quita el mínimo que
      // tendría. En la lista las dos cosas se leen «sin mínimo».
      if (a[id] === d[id]) return [];
      return [
        {
          tipo: campo === "pesos" ? "peso" : "minimo",
          elemento: nombreDe(id),
          forma,
          antes: a[id] ?? null,
          despues: d[id] ?? null,
        },
      ];
    });
  });
}
