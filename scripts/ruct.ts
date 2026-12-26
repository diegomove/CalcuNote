/**
 * Descarga del RUCT las universidades y los grados, y genera con ellos
 * supabase/seed.sql (ADR-0022). El RUCT no ofrece descarga en bloque: se leen
 * las tablas de su web, universidad por universidad.
 *
 *   npm run catalogo:actualizar
 *
 * Si algo no cuadra (faltan filas, la web ha cambiado), falla sin escribir nada.
 */
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const RUCT = "https://www.educacion.gob.es/ruct/";
const POR_PAGINA = 25;
/** Peticiones a la vez: pocas, para no cargar el servidor del ministerio. */
const A_LA_VEZ = 4;

export type FilaRuct = { codigo: string; titulo: string; estado: string };
export type Grado = { nombre: string; codigos: string[] };
export type Universidad = {
  codigo: string;
  nombre: string;
  siglas: string[];
  grados: Grado[];
};

const TILDES: Record<string, string> = {
  acute: "\u0301",
  grave: "\u0300",
  circ: "\u0302",
  uml: "\u0308",
  tilde: "\u0303",
  cedil: "\u0327",
};
const ENTIDADES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  middot: "·",
  ordf: "ª",
  ordm: "º",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  ndash: "–",
  mdash: "—",
};

/** El texto de un trozo de HTML, sin etiquetas ni entidades. */
export function texto(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(#x?[\da-f]+|[a-z]+);/gi, (entidad, nombre: string) => {
      if (nombre.startsWith("#")) {
        const hexadecimal = /^#x/i.test(nombre);
        return String.fromCodePoint(
          parseInt(nombre.slice(hexadecimal ? 2 : 1), hexadecimal ? 16 : 10),
        );
      }
      const [, letra, tilde] =
        /^([a-z])(acute|grave|circ|uml|tilde|cedil)$/i.exec(nombre) ?? [];
      if (letra && tilde) return (letra + TILDES[tilde]).normalize("NFC");
      const caracter = ENTIDADES[nombre];
      if (caracter === undefined)
        throw new Error(`Entidad HTML desconocida: ${entidad}`);
      return caracter;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** Las opciones del desplegable de universidades: [código, nombre]. */
export function leerUniversidades(html: string): [string, string][] {
  const lista = /<select name="codigoUniversidad"[\s\S]*?<\/select>/.exec(html);
  if (!lista) throw new Error("No está el desplegable de universidades");
  return [
    ...lista[0].matchAll(/<option value="(\d+)"[^>]*>([\s\S]*?)<\/option>/g),
  ].map((m) => [m[1]!, texto(m[2]!)]);
}

/** Una página del listado de títulos: sus filas y cuántos hay en total. */
export function leerPagina(html: string): { total: number; filas: FilaRuct[] } {
  // Las filas de los títulos a extinguir llevan una clase más.
  const filas = [
    ...html.matchAll(/<tr class="(?:odd|even)[^"]*">([\s\S]*?)<\/tr>/g),
  ].map((fila) => {
    const celdas = [...fila[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(
      (c) => texto(c[1]!),
    );
    const [codigo, titulo, , , estado] = celdas;
    if (!codigo || !titulo || !estado)
      throw new Error(`Fila con otro formato: ${celdas.join(" | ")}`);
    return { codigo, titulo, estado };
  });
  const total = /([\d.,]+) registros encontrados/.exec(html);
  return {
    total: total ? Number(total[1]!.replace(/\D/g, "")) : filas.length,
    filas,
  };
}

/** «Graduado o Graduada en X por la Universidad Y» → «X». */
export function nombreGrado(titulo: string): string {
  return titulo
    .replace(/^Graduado o Graduada en /, "")
    .replace(/ por (?:la|el) (?:Univ|CUNEF|ESIC|IE |Mondrag).*$/, "")
    .trim();
}

/** Para comparar nombres: sin mayúsculas ni tildes, como `normalizar_texto` en la base. */
const clave = (nombre: string) =>
  nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/**
 * Los grados de una universidad: sin los extinguidos, y con una sola entrada
 * por nombre aunque tenga varios códigos (plan antiguo y nuevo). Si se
 * escriben distinto, gana el nombre del vigente.
 */
export function agruparGrados(filas: FilaRuct[]): Grado[] {
  const aExtinguir = (f: FilaRuct) => f.estado.includes("A EXTINGUIR");
  const validas = filas
    .filter((f) => !f.estado.includes("EXTINGUIDA"))
    .sort(
      (a, b) =>
        Number(aExtinguir(a)) - Number(aExtinguir(b)) ||
        a.codigo.localeCompare(b.codigo),
    );
  const grados = new Map<string, Grado>();
  for (const { codigo, titulo } of validas) {
    const nombre = nombreGrado(titulo);
    const grado = grados.get(clave(nombre));
    if (!grado) grados.set(clave(nombre), { nombre, codigos: [codigo] });
    else if (!grado.codigos.includes(codigo)) grado.codigos.push(codigo);
  }
  return [...grados.values()]
    .map((g) => ({ ...g, codigos: g.codigos.sort() }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
}

const literal = (t: string) => `'${t.replaceAll("'", "''")}'`;

/** El seed: se puede ejecutar las veces que haga falta, y nunca borra nada. */
export function generarSeed(
  universidades: Universidad[],
  fecha: string,
): string {
  const grados = universidades.flatMap((u) =>
    u.grados.map(
      (g) =>
        `  (${literal(u.codigo)}, ${literal(g.nombre)}, '{${g.codigos.join(",")}}')`,
    ),
  );
  return `-- GENERADO por scripts/ruct.ts (npm run catalogo:actualizar). No editar a mano.
-- Origen de los datos: Ministerio de Ciencia, Innovación y Universidades,
-- Registro de Universidades, Centros y Títulos (RUCT). Consultado el ${fecha}.
-- Se puede ejecutar varias veces: actualiza lo que hay y no borra nada (ADR-0022).

-- Si un usuario ya había añadido una de estas universidades (#17), se le pone
-- el código y pasa a ser la oficial, con lo que cuelgue de ella.
with ruct (codigo, nombre, siglas) as (values
${universidades.map((u) => `  (${literal(u.codigo)}, ${literal(u.nombre)}, '{${u.siglas.map(clave).join(",")}}'::text[])`).join(",\n")}
), adoptadas as (
  update public.universidades u
  set codigo_ruct = r.codigo, nombre = r.nombre, siglas = r.siglas, verificada = true
  from ruct r
  where u.codigo_ruct is null
    and u.busqueda = public.normalizar_texto(r.nombre)
    and not exists (select from public.universidades o where o.codigo_ruct = r.codigo)
  returning u.codigo_ruct
)
insert into public.universidades (codigo_ruct, nombre, siglas, verificada)
select codigo, nombre, siglas, true from ruct
where codigo not in (select codigo_ruct from adoptadas)
on conflict (codigo_ruct) do update
  set nombre = excluded.nombre, siglas = excluded.siglas, verificada = true
  where (universidades.nombre, universidades.siglas, universidades.verificada)
    is distinct from (excluded.nombre, excluded.siglas, true);

insert into public.grados (universidad_id, nombre, codigos_ruct, verificado)
select u.id, g.nombre, g.codigos::text[], true
from (values
${grados.join(",\n")}
) as g (universidad, nombre, codigos)
join public.universidades u on u.codigo_ruct = g.universidad
on conflict (universidad_id, busqueda) do update
  set nombre = excluded.nombre,
      codigos_ruct = excluded.codigos_ruct,
      verificado = true
  where (grados.nombre, grados.codigos_ruct, grados.verificado)
    is distinct from (excluded.nombre, excluded.codigos_ruct, true);
`;
}

async function pedir(ruta: string): Promise<string> {
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await fetch(RUCT + ruta, {
        signal: AbortSignal.timeout(30_000),
      });
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      return new TextDecoder("windows-1252").decode(
        await respuesta.arrayBuffer(),
      );
    } catch (error) {
      if (intento === 4) throw error;
      await new Promise((r) => setTimeout(r, 2000 * intento));
    }
  }
}

async function descargarGrados(universidad: string): Promise<FilaRuct[]> {
  const filas: FilaRuct[] = [];
  let total = 0;
  for (let pagina = 1; pagina === 1 || filas.length < total; pagina++) {
    const leida = leerPagina(
      await pedir(
        `listaestudios?actual=estudios&consulta=1&codigoTipo=G&codigoUniversidad=${universidad}&d-1335801-p=${pagina}`,
      ),
    );
    total = leida.total;
    filas.push(...leida.filas);
    if (pagina > Math.ceil(total / POR_PAGINA)) break;
  }
  if (filas.length !== total)
    throw new Error(
      `Universidad ${universidad}: ${filas.length} títulos de ${total}`,
    );
  return filas;
}

async function actualizar() {
  const lista = leerUniversidades(
    await pedir("consultaestudios?actual=estudios"),
  );
  // El RUCT no las trae en sus listados: se mantienen a mano, por código.
  const siglas: Record<string, string[]> = JSON.parse(
    await readFile("scripts/siglas.json", "utf8"),
  );
  const universidades: Universidad[] = [];
  const pendientes = [...lista];
  await Promise.all(
    Array.from({ length: A_LA_VEZ }, async () => {
      for (let u = pendientes.shift(); u; u = pendientes.shift()) {
        const grados = agruparGrados(await descargarGrados(u[0]));
        // Sin grados no hay nada que navegar (centros extranjeros, la UIMP…).
        if (grados.length > 0)
          universidades.push({
            codigo: u[0],
            nombre: u[1],
            siglas: siglas[u[0]] ?? [],
            grados,
          });
      }
    }),
  );
  universidades.sort((a, b) => a.codigo.localeCompare(b.codigo));

  const total = universidades.reduce((n, u) => n + u.grados.length, 0);
  // Muchos menos que en 2026 (94 y 3.846): la web ha cambiado o responde mal.
  if (universidades.length < 80 || total < 3000)
    throw new Error(
      `Muy pocos datos: ${universidades.length} universidades, ${total} grados`,
    );

  const sobran = Object.keys(siglas).filter(
    (codigo) => !universidades.some((u) => u.codigo === codigo),
  );
  if (sobran.length > 0)
    throw new Error(
      `Siglas de universidades que no están: ${sobran.join(", ")}`,
    );

  const fecha = new Date().toISOString().slice(0, 10);
  await writeFile("supabase/seed.sql", generarSeed(universidades, fecha));
  await writeFile(
    "src/server/catalogo/origen.json",
    `${JSON.stringify({ consultado: fecha }, null, 2)}\n`,
  );
  console.log(`${universidades.length} universidades y ${total} grados`);
}

// Solo al ejecutarlo, no al importarlo desde los tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await actualizar();
