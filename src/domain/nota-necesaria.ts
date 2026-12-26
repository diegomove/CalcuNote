import { evaluarAsignatura, notaFinal, posiblesDe } from "./evaluacion";
import { escenarios, resolver, type Elecciones } from "./opciones";
import { EPSILON } from "./precision";
import { objetivoDe, topeDe } from "./reglas";
import type {
  Asignatura,
  Bonus,
  Componente,
  MinimoIncumplido,
  Motivo,
  MotivoImposible,
  NotaNecesaria,
} from "./tipos";

type Hueco = {
  id: string;
  /** Fracción del nivel en el que se está calculando (al final, de la nota final). */
  pesoEfectivo: number;
  /** Nota por debajo de la cual no puede quedar (por su mínimo o el de un bloque). */
  suelo: number;
};

type Nivel = {
  /** Huecos del nivel, con el peso relativo a este nivel. */
  huecos: Hueco[];
  /** Lo que ya aporta lo evaluado del nivel (huecos a 0). */
  asegurada: number;
  /** Primer mínimo de bloque que ya no se puede alcanzar, de abajo arriba. */
  inalcanzable?: MotivoImposible;
};

/**
 * Nota que necesita cada hueco para llegar al objetivo, respetando las notas
 * mínimas. Con opciones, se prueba cada combinación:
 * - en modo «mejor» cuenta la que pide menos, porque el motor se quedará con
 *   la que más nota dé;
 * - en modo «en orden», si aún no se sabe qué rama se aplicará, cuenta la más
 *   exigente de las que todavía son posibles, para no prometer nunca de más
 *   (ADR-0013). Solo es imposible si lo son todas.
 */
export function calcularNotaNecesaria(asignatura: Asignatura): NotaNecesaria {
  const intentos = escenarios(
    asignatura.componentes,
    asignatura.evaluacion,
    posiblesDe(asignatura),
  ).map((e) => ({ rama: e.rama, ...conElecciones(asignatura, e.elecciones) }));
  // Sin ningún hueco que cuente (con ninguna opción), no hay nada que pedir.
  if (intentos.every((i) => !i.hayHuecos)) return { tipo: "sin_huecos" };

  const porRama = new Map<string, NotaNecesaria>();
  for (const { rama, resultado } of intentos) {
    const actual = porRama.get(rama);
    // Dentro de una rama: la que pide menos (asegurado < por hueco < imposible).
    if (!actual || dificultad(resultado) < dificultad(actual) - EPSILON) {
      porRama.set(rama, resultado);
    }
  }
  // Entre ramas: la que pide más, pero una imposible solo si lo son todas.
  // Orden: imposible < asegurado < por hueco (la nota más alta que pide).
  const exigencia = (r: NotaNecesaria) => {
    if (r.tipo === "imposible") return -Infinity;
    if (r.tipo === "asegurado") return -Number.MAX_VALUE;
    return dificultad(r);
  };
  return [...porRama.values()].reduce((exigente, r) =>
    exigencia(r) > exigencia(exigente) + EPSILON ? r : exigente,
  );
}

function dificultad(resultado: NotaNecesaria): number {
  if (resultado.tipo === "asegurado") return -Infinity;
  if (resultado.tipo !== "por_hueco") return Infinity;
  return Math.max(...Object.values(resultado.notas));
}

/** Nota necesaria con unas opciones concretas. */
function conElecciones(
  asignatura: Asignatura,
  elecciones: Elecciones,
): { resultado: NotaNecesaria; hayHuecos: boolean } {
  const hayHuecos = (resultado: NotaNecesaria) => ({
    resultado,
    hayHuecos: true,
  });
  const { escala } = asignatura;
  const objetivo = objetivoDe(asignatura);
  const resumen = evaluarAsignatura(asignatura, { elecciones });
  const arbol = resolver(
    asignatura.componentes,
    asignatura.evaluacion,
    null,
    elecciones,
  );
  if (tieneBonus(asignatura)) {
    return conBusqueda(asignatura, elecciones, arbol, resumen.motivos);
  }
  const nivel = recorrer(arbol, escala.max);

  // Sin huecos que cuenten con estas opciones, lo decide la nota que ya hay.
  if (nivel.huecos.length === 0) {
    const llega = notaFinal(resumen, asignatura) >= objetivo - EPSILON;
    return {
      resultado: llega
        ? { tipo: "asegurado" }
        : {
            tipo: "imposible",
            motivo: { tipo: "objetivo_inalcanzable", objetivo },
          },
      hayHuecos: false,
    };
  }

  // Un mínimo ya incumplido deja la nota en el tope, pase lo que pase.
  const incumplido = resumen.motivos.find(
    (m): m is MinimoIncumplido => m.tipo === "minimo_incumplido",
  );
  if (incumplido && topeDe(asignatura) < objetivo - EPSILON) {
    return hayHuecos({ tipo: "imposible", motivo: incumplido });
  }
  if (nivel.inalcanzable) {
    return hayHuecos({ tipo: "imposible", motivo: nivel.inalcanzable });
  }

  const x = nivelUniforme(nivel.huecos, objetivo - nivel.asegurada);
  // Un hueco que no pesa (solo es condición de la rama) pide solo su suelo.
  const notas = nivel.huecos.map(
    (h) =>
      [
        h.id,
        h.pesoEfectivo < EPSILON ? h.suelo : Math.max(x, h.suelo),
      ] as const,
  );
  if (notas.some(([, nota]) => nota > escala.max + EPSILON)) {
    return hayHuecos({
      tipo: "imposible",
      motivo: { tipo: "objetivo_inalcanzable", objetivo },
    });
  }
  // Con cualquier nota en los huecos ya se llega.
  if (notas.every(([, nota]) => nota <= escala.min + EPSILON)) {
    return hayHuecos({ tipo: "asegurado" });
  }
  return hayHuecos({
    tipo: "por_hueco",
    notas: Object.fromEntries(
      notas.map(([id, nota]) => [id, Math.max(nota, escala.min)]),
    ),
    opciones: resumen.aplicadas,
  });
}

/**
 * Algoritmo del ADR-0007: nota uniforme `x` tal que Σ peso·max(x, suelo) = falta.
 * Se supone `x` en todos los huecos; los que tienen el suelo por encima se fijan
 * en su suelo y se recalcula `x` con los que quedan libres, hasta que no cambie
 * nada (como mucho, tantas vueltas como huecos).
 */
function nivelUniforme(huecos: Hueco[], falta: number): number {
  const fijados = new Set<Hueco>();
  for (;;) {
    const libres = huecos.filter((h) => !fijados.has(h));
    const aportacionFijada = [...fijados].reduce(
      (total, h) => total + h.pesoEfectivo * h.suelo,
      0,
    );
    const pesoLibre = libres.reduce((total, h) => total + h.pesoEfectivo, 0);
    const resto = falta - aportacionFijada;
    // Sin peso libre, los huecos que quedan no pueden aportar nada.
    if (pesoLibre < EPSILON) return resto > EPSILON ? Infinity : -Infinity;
    const x = resto / pesoLibre;
    const nuevos = libres.filter((h) => h.suelo > x);
    if (nuevos.length === 0) return x;
    for (const h of nuevos) fijados.add(h);
  }
}

/**
 * Recorre el árbol de abajo arriba. En cada bloque con mínimo, sube el suelo de
 * sus huecos hasta la nota uniforme que lo deja justo en su mínimo; después,
 * reescala el peso de los huecos al nivel del padre.
 */
function recorrer(componentes: Componente[], maximo: number): Nivel {
  const huecos: Hueco[] = [];
  let suma = 0;
  let inalcanzable: MotivoImposible | undefined;
  for (const componente of componentes) {
    const propio = nivelDe(componente, maximo);
    for (const h of propio.huecos) {
      h.pesoEfectivo = (h.pesoEfectivo * componente.peso) / 100;
      huecos.push(h);
    }
    suma += componente.peso * propio.asegurada;
    inalcanzable ??= propio.inalcanzable;
  }
  return { huecos, asegurada: suma / 100, inalcanzable };
}

function nivelDe(componente: Componente, maximo: number): Nivel {
  if (!("hijos" in componente)) {
    if (componente.nota !== null) {
      return { huecos: [], asegurada: componente.nota };
    }
    const suelo = componente.minimo ?? -Infinity;
    return {
      huecos: [{ id: componente.id, pesoEfectivo: 1, suelo }],
      asegurada: 0,
    };
  }
  const nivel = recorrer(componente.hijos, maximo);
  const { minimo } = componente;
  if (minimo !== undefined && nivel.huecos.length > 0) {
    const y = nivelUniforme(nivel.huecos, minimo - nivel.asegurada);
    for (const h of nivel.huecos) h.suelo = Math.max(h.suelo, y);
    if (y > maximo + EPSILON) {
      nivel.inalcanzable ??= {
        tipo: "minimo_inalcanzable",
        componenteId: componente.id,
        minimo,
      };
    }
  }
  return nivel;
}

function tieneBonus(asignatura: Asignatura): boolean {
  const conBonus = (c: Componente): boolean =>
    c.bonus !== undefined || ("hijos" in c && c.hijos.some(conBonus));
  return (
    asignatura.bonus !== undefined || asignatura.componentes.some(conBonus)
  );
}

type Pendiente = {
  id: string;
  /** Su mínimo propio (o el de la rama, si es condición «en orden»). */
  suelo: number;
  /** false si no pesa con estas opciones: solo pide su suelo. */
  pesa: boolean;
};

/**
 * Huecos del árbol ya resuelto con unas opciones, y las notas de bonus aún sin
 * poner de los componentes que siguen en él (y de la asignatura).
 */
function pendientes(asignatura: Asignatura, arbol: Componente[]): Pendiente[] {
  const bonusDe = new Map<string | null, Bonus>();
  const anotar = (cs: Componente[]) =>
    cs.forEach((c) => {
      if (c.bonus) bonusDe.set(c.id, c.bonus);
      if ("hijos" in c) anotar(c.hijos);
    });
  anotar(asignatura.componentes);
  if (asignatura.bonus) bonusDe.set(null, asignatura.bonus);

  const lista: Pendiente[] = [];
  const delBonus = (bloqueId: string | null, pesa: boolean) => {
    const bonus = bonusDe.get(bloqueId);
    if (bonus && bonus.elemento.nota === null) {
      lista.push({ id: bonus.elemento.id, suelo: -Infinity, pesa });
    }
  };
  const recorrerArbol = (cs: Componente[], pesa: boolean) => {
    for (const c of cs) {
      const pesaAqui = pesa && c.peso > EPSILON;
      if ("hijos" in c) {
        recorrerArbol(c.hijos, pesaAqui);
        delBonus(c.id, pesaAqui);
      } else {
        if (c.nota === null) {
          lista.push({
            id: c.id,
            suelo: c.minimo ?? -Infinity,
            pesa: pesaAqui,
          });
        }
        delBonus(c.id, pesaAqui);
      }
    }
  };
  recorrerArbol(arbol, true);
  delBonus(null, true);
  return lista;
}

/** Copia de la asignatura con una nota puesta en cada hueco y bonus. */
function rellenar(
  asignatura: Asignatura,
  notas: ReadonlyMap<string, number>,
): Asignatura {
  const conBonus = <T extends { bonus?: Bonus | undefined }>(x: T): T => {
    const nota = x.bonus && notas.get(x.bonus.elemento.id);
    return x.bonus && nota !== undefined
      ? { ...x, bonus: { ...x.bonus, elemento: { ...x.bonus.elemento, nota } } }
      : x;
  };
  const componentes = (cs: Componente[]): Componente[] =>
    cs.map((c) =>
      "hijos" in c
        ? conBonus({ ...c, hijos: componentes(c.hijos) })
        : conBonus({ ...c, nota: notas.get(c.id) ?? c.nota }),
    );
  return conBonus({
    ...asignatura,
    componentes: componentes(asignatura.componentes),
  });
}

/**
 * Con bonus la nota final deja de ser lineal (x·(1 + x/100)), pero sigue
 * creciendo con cualquier nota: se busca por bisección la menor nota
 * uniforme `x` que llega al objetivo, con `max(x, suelo)` en cada hueco y
 * evaluando el árbol entero (ADR-0017). Las condiciones del bonus se
 * comprueban con `x` puesta, así que nunca se promete de más.
 */
function conBusqueda(
  asignatura: Asignatura,
  elecciones: Elecciones,
  arbol: Componente[],
  motivos: Motivo[],
): { resultado: NotaNecesaria; hayHuecos: boolean } {
  const { escala } = asignatura;
  const objetivo = objetivoDe(asignatura);
  const huecos = pendientes(asignatura, arbol);
  const notasCon = (x: number) =>
    new Map(
      huecos.map((h) => [
        h.id,
        !h.pesa && Number.isFinite(h.suelo) ? h.suelo : Math.max(x, h.suelo),
      ]),
    );
  const llega = (x: number) =>
    notaFinal(
      evaluarAsignatura(rellenar(asignatura, notasCon(x)), { elecciones }),
      asignatura,
    ) >=
    objetivo - EPSILON;
  const inalcanzable = {
    tipo: "imposible",
    motivo: { tipo: "objetivo_inalcanzable", objetivo },
  } as const;

  if (huecos.length === 0) {
    return {
      resultado: llega(escala.min) ? { tipo: "asegurado" } : inalcanzable,
      hayHuecos: false,
    };
  }
  const incumplido = motivos.find(
    (m): m is MinimoIncumplido => m.tipo === "minimo_incumplido",
  );
  if (incumplido && topeDe(asignatura) < objetivo - EPSILON) {
    return {
      resultado: { tipo: "imposible", motivo: incumplido },
      hayHuecos: true,
    };
  }
  if (!llega(escala.max)) return { resultado: inalcanzable, hayHuecos: true };
  let bajo = escala.min;
  let alto = escala.max;
  if (llega(escala.min)) {
    alto = escala.min;
    // Como en el algoritmo lineal: asegurado solo si ningún mínimo pide nada.
    const piden = [...notasCon(alto).values()].some(
      (n) => n > escala.min + EPSILON,
    );
    if (!piden) return { resultado: { tipo: "asegurado" }, hayHuecos: true };
  }
  // Cada vuelta parte el intervalo por la mitad: 60 vueltas sobran para la
  // precisión de un double en cualquier escala.
  for (let i = 0; i < 60 && alto > bajo; i++) {
    const medio = (bajo + alto) / 2;
    if (llega(medio)) alto = medio;
    else bajo = medio;
  }
  return {
    resultado: {
      tipo: "por_hueco",
      notas: Object.fromEntries(
        [...notasCon(alto)].map(([id, nota]) => [
          id,
          Math.max(nota, escala.min),
        ]),
      ),
      opciones: evaluarAsignatura(asignatura, { elecciones }).aplicadas,
    },
    hayHuecos: true,
  };
}
