/**
 * Copias de seguridad de la base de datos (ADR-0033, docs/copias.md):
 *
 *   npm run copia                        hace una, cifrada
 *   npm run copia -- comprobar [archivo] la restaura aparte, en local, y cuenta
 *
 * La dirección de la base y la clave de cifrado se leen de un archivo fuera
 * del repo, o de las variables COPIA_BD y COPIA_CLAVE. Usa el Postgres del
 * Supabase local, así que tiene que estar en marcha.
 */
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const CONTENEDOR = "supabase_db_CalcuNote";
const AJUSTES = join(homedir(), ".config/calcunote/copias.env");
const PRUEBA = "copia_prueba";
/** Lo borrado no puede seguir en las copias más tiempo (página /privacidad). */
const DIAS = 30;
const NOMBRE = /^calcunote-\d{4}-\d{2}-\d{2}-\d{6}\.dump\.gpg$/;

// Lo que se cree, solo para quien lo ejecuta.
process.umask(0o077);
if (existsSync(AJUSTES)) {
  if (statSync(AJUSTES).mode & 0o077)
    salir(
      `Otros usuarios pueden leer ${AJUSTES}. Ejecuta: chmod 600 ${AJUSTES}`,
    );
  process.loadEnvFile(AJUSTES);
}
const { COPIA_BD, COPIA_CLAVE } = process.env;
const carpeta =
  process.env.COPIA_CARPETA ?? join(homedir(), "copias-calcunote");
if (!COPIA_CLAVE || COPIA_CLAVE.length < 20)
  salir(`Falta COPIA_CLAVE, de 20 caracteres o más (en ${AJUSTES}).`);

const [orden = "hacer", archivo] = process.argv.slice(2);
if (orden === "hacer") hacer();
else if (orden === "comprobar") comprobar(archivo ?? ultima());
else salir("Uso: npm run copia [-- comprobar [archivo]]");

function hacer() {
  if (!COPIA_BD)
    salir(`Falta COPIA_BD, la dirección de la base (en ${AJUSTES}).`);
  // A mano y no con URL: así la contraseña se escribe tal cual, con cualquier
  // símbolo. Llega hasta la última arroba.
  const partes =
    /^postgres(?:ql)?:\/\/([^:]+):(.+)@([^:/@]+):(\d+)\/([^/?]+)$/.exec(
      COPIA_BD,
    );
  // Sin enseñarla: lleva la contraseña.
  if (!partes) salir("COPIA_BD no es una dirección válida (postgresql://…).");
  const [, usuario, contrasena, servidor, puerto, base] = partes as unknown as [
    string,
    ...string[],
  ];
  // La contraseña va por el entorno: en los argumentos la vería cualquier
  // proceso. `auth` hace falta entero: sin las sesiones, quien no se ha
  // registrado no podría volver a sus notas.
  const volcado = ejecutar(
    "docker",
    [
      ...["exec", "-e", "PGPASSWORD", "-e", "PGSSLMODE", CONTENEDOR, "pg_dump"],
      ...["-h", servidor!, "-p", puerto!],
      ...["-U", usuario!],
      ...["-d", base!],
      ...["--format=custom", "--schema=public", "--schema=auth"],
    ],
    {
      entorno: {
        PGPASSWORD: contrasena!,
        PGSSLMODE: ["localhost", "127.0.0.1"].includes(servidor!)
          ? "prefer"
          : "require",
      },
    },
  );

  mkdirSync(carpeta, { recursive: true, mode: 0o700 });
  const fecha = new Date().toISOString().slice(0, 19);
  const nombre = `calcunote-${fecha.replace("T", "-").replaceAll(":", "")}.dump.gpg`;
  const destino = join(carpeta, nombre);
  // Primero con otro nombre: una copia a medias no debe parecer buena.
  gpg(
    ["--symmetric", "--cipher-algo", "AES256", "--output", `${destino}.tmp`],
    volcado,
  );
  renameSync(`${destino}.tmp`, destino);
  console.log(
    `Copia hecha: ${destino} (${Math.ceil(statSync(destino).size / 1024)} KB)`,
  );

  const limite = Date.now() - DIAS * 24 * 60 * 60 * 1000;
  for (const vieja of copias())
    if (vieja !== nombre && statSync(join(carpeta, vieja)).mtimeMs < limite) {
      rmSync(join(carpeta, vieja));
      console.log(`Borrada por tener más de ${DIAS} días: ${vieja}`);
    }
}

/** Restaura la copia en una base aparte del Postgres local, que luego borra. */
function comprobar(ruta: string) {
  if (!existsSync(ruta)) salir(`No existe ${ruta}`);
  const volcado = gpg(["--decrypt"], readFileSync(ruta));
  sql("postgres", `drop database if exists ${PRUEBA}`);
  sql("postgres", `create database ${PRUEBA}`);
  try {
    sql(
      PRUEBA,
      `drop schema public; create schema extensions;
       create extension pg_trgm schema extensions;
       create extension pgcrypto schema extensions;
       create extension "uuid-ossp" schema extensions`,
    );
    // Se para al primer error: las claves ajenas y los límites se comprueban.
    ejecutar(
      "docker",
      [
        ...["exec", "-i", CONTENEDOR, "pg_restore", "-U", "supabase_admin"],
        ...["-h", "127.0.0.1", "-d", PRUEBA, "--exit-on-error"],
        ...["--no-owner", "--no-privileges"],
      ],
      { entrada: volcado, entorno: {} },
    );
    const cuentas = sql(
      PRUEBA,
      `select 'Cuentas: ' || count(*) from auth.users
       union all select 'Sesiones: ' || count(*) from auth.sessions
       union all select 'Semestres: ' || count(*) from public.semestres
       union all select 'Asignaturas: ' || count(*) from public.asignaturas
       union all select 'Plantillas: ' || count(*) from public.plantillas
       union all select 'Universidades: ' || count(*) from public.universidades`,
    );
    console.log(`${ruta}\nSe puede restaurar. Contiene:\n${cuentas}`);
  } finally {
    sql("postgres", `drop database if exists ${PRUEBA}`);
  }
}

function copias() {
  return existsSync(carpeta)
    ? readdirSync(carpeta)
        .filter((n) => NOMBRE.test(n))
        .sort()
    : [];
}

function ultima() {
  const nombre = copias().at(-1);
  return nombre ? join(carpeta, nombre) : salir(`No hay copias en ${carpeta}`);
}

function sql(base: string, consulta: string) {
  return ejecutar(
    "docker",
    [
      ...["exec", "-i", CONTENEDOR, "psql", "-U", "supabase_admin"],
      ...["-h", "127.0.0.1", "-d", base, "-qAt", "-v", "ON_ERROR_STOP=1"],
    ],
    { entrada: Buffer.from(consulta) },
  )
    .toString()
    .trim();
}

/** La clave va por un descriptor aparte (el 3), nunca en los argumentos. */
function gpg(argumentos: string[], entrada: Buffer) {
  return ejecutar(
    "bash",
    [
      "-c",
      'exec gpg --batch --quiet --yes --pinentry-mode loopback --passphrase-fd 3 "$@" 3<<<"$COPIA_CLAVE"',
      "gpg",
      ...argumentos,
    ],
    { entrada, entorno: { COPIA_CLAVE: COPIA_CLAVE! } },
  );
}

function ejecutar(
  programa: string,
  argumentos: string[],
  {
    entrada,
    entorno,
  }: { entrada?: Buffer; entorno?: Record<string, string> } = {},
) {
  const { PATH, HOME } = process.env;
  const r = spawnSync(programa, argumentos, {
    input: entrada,
    env: { PATH, HOME, NODE_ENV: "production", ...entorno },
    maxBuffer: 2 ** 30,
  });
  if (r.error || r.status !== 0)
    // El fallo se lanza, y no se sale, para que se borre la base de prueba.
    throw new Error(
      `${programa} ha fallado: ${r.error?.message ?? r.stderr.toString().slice(0, 1000)}`,
    );
  return r.stdout;
}

function salir(motivo: string): never {
  console.error(motivo);
  process.exit(1);
}
