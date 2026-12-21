import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

import { GraficoMedias } from "@/components/carrera/grafico-medias";
import {
  EditarCarrera,
  NuevaCarrera,
} from "@/components/carreras/paneles-carrera";
import { RecordarCarrera } from "@/components/carreras/recordar-carrera";
import { EnlaceBoton } from "@/components/ui";
import {
  escalasPredefinidas,
  estadisticasCarrera,
  formatearNota,
} from "@/domain";
import { obtenerExpediente } from "@/server/semestres/consultas";

export const metadata: Metadata = { title: "Mi carrera · CalcuNote" };

/** Las notas de la carrera van siempre en 0–10 (ADR-0008). */
const nota = (n: number) => formatearNota(n, escalasPredefinidas.espana);
const numero = (n: number) => new Intl.NumberFormat("es-ES").format(n);

/** Mi carrera: el expediente de todos los semestres (issue #42). */
export default async function PaginaCarrera({
  searchParams,
}: PageProps<"/carrera">) {
  const t = await getTranslations("Carrera");
  const tc = await getTranslations("Carreras");
  const { carrera } = await searchParams;
  const { carreras, actual, semestres } = await obtenerExpediente(
    typeof carrera === "string" ? carrera : undefined,
  );
  const e = estadisticasCarrera(
    semestres.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      asignaturas: s.asignaturas,
    })),
  );
  const vacia = semestres.every((s) => s.asignaturas.length === 0);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
      >
        {t("volver")}
      </Link>
      {/* Con varias carreras (issue #47), se elige aquí cuál ver. */}
      {carreras.length > 1 && (
        <nav aria-label={tc("elegir")} className="mt-3 flex flex-wrap gap-2">
          {carreras.map((c) => (
            <Link
              key={c.id}
              href={`/carrera?carrera=${c.id}`}
              aria-current={c.id === actual?.id ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-control border border-borde-control px-3.5 text-md transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover aria-[current=page]:border-accion aria-[current=page]:bg-accion aria-[current=page]:text-sobre-accion"
            >
              {c.nombre}
            </Link>
          ))}
        </nav>
      )}
      <div className="mt-2 flex items-center gap-1">
        <h1 className="min-w-0 text-xl font-bold tracking-tight break-words">
          {actual?.nombre ?? t("titulo")}
        </h1>
        {actual && <EditarCarrera carrera={actual} />}
        {actual && <RecordarCarrera id={actual.id} />}
      </div>

      {vacia ? (
        <div className="mt-2 flex flex-col items-start gap-6">
          <p className="text-md text-texto-suave">{t("vacia")}</p>
          <EnlaceBoton href="/" variante="primario">
            {t("irASemestres")}
          </EnlaceBoton>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-5">
          <Medias e={e} />

          <Seccion titulo={t("asignaturas.titulo")}>
            <Datos
              datos={[
                [t("asignaturas.superadas"), numero(e.superadas)],
                [t("asignaturas.suspendidas"), numero(e.suspendidas)],
                [t("asignaturas.enCurso"), numero(e.enCurso)],
                ...(e.ectsTotales > 0
                  ? [
                      [
                        t("asignaturas.ects"),
                        t("deTotal", {
                          valor: numero(e.ectsConseguidos),
                          total: numero(e.ectsTotales),
                        }),
                      ] as [string, string],
                    ]
                  : []),
              ]}
            />
          </Seccion>

          {e.mejor && e.peor && (
            <Seccion titulo={t("notas.titulo")}>
              <dl className="flex flex-col gap-4">
                <Destacada etiqueta={t("notas.mejor")} destacada={e.mejor} />
                {e.peor !== e.mejor && e.peor.nota !== e.mejor.nota && (
                  <Destacada etiqueta={t("notas.peor")} destacada={e.peor} />
                )}
              </dl>
            </Seccion>
          )}

          {e.mejor && (
            <Seccion titulo={t("calificaciones.titulo")}>
              <Barras
                maximo={Math.max(...Object.values(e.reparto))}
                filas={(
                  ["sobresaliente", "notable", "aprobado", "suspenso"] as const
                ).map((clave) => ({
                  nombre: t(`calificaciones.${clave}`),
                  valor: e.reparto[clave],
                  texto: numero(e.reparto[clave]),
                }))}
              />
            </Seccion>
          )}

          <Seccion titulo={t("porSemestre")}>
            <GraficoMedias semestres={e.porSemestre} escala={e.escala} />
          </Seccion>
        </div>
      )}
      {actual && (
        <div className="mt-10">
          <NuevaCarrera />
        </div>
      )}
    </main>
  );
}

/**
 * Las cuatro medias. Las que dan lo mismo que la básica no se repiten: sin
 * ECTS o si coinciden, ponderada y básica son una sola «Media»; sin
 * repeticiones, la del mejor intento es la básica.
 */
async function Medias({ e }: { e: ReturnType<typeof estadisticasCarrera> }) {
  const t = await getTranslations("Carrera.medias");
  if (e.mediaBasica === null) return null;
  const basica = nota(e.mediaBasica);
  const ponderada = e.mediaPonderada === null ? null : nota(e.mediaPonderada);
  const juntas = ponderada === null || ponderada === basica;
  const datos: [string, string][] = juntas
    ? [[t("media"), basica]]
    : [
        [t("ponderada"), ponderada],
        [t("basica"), basica],
      ];
  const mejorIntento =
    e.mediaMejorIntento === null ? null : nota(e.mediaMejorIntento);
  if (e.hayRepetidas && mejorIntento !== null && mejorIntento !== basica)
    datos.push([t("mejorIntento"), mejorIntento]);
  const aprobadas = e.mediaAprobadas === null ? null : nota(e.mediaAprobadas);
  if (aprobadas !== null && aprobadas !== basica)
    datos.push([t("aprobadas"), aprobadas]);

  return (
    <Seccion titulo={t("titulo")}>
      <Datos datos={datos} />
    </Seccion>
  );
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-label={titulo}
      className="rounded-panel border border-linea bg-panel px-4.5 py-4"
    >
      <h2 className="text-md font-bold">{titulo}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Datos({ datos }: { datos: [string, string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 gap-y-4">
      {datos.map(([etiqueta, valor]) => (
        <div key={etiqueta} className="flex flex-col gap-0.5">
          <dt className="text-sm text-texto-suave">{etiqueta}</dt>
          <dd className="text-lg font-semibold">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function Destacada({
  etiqueta,
  destacada,
}: {
  etiqueta: string;
  destacada: { nombre: string; semestre: string; nota: number };
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-sm text-texto-suave">{etiqueta}</dt>
        <dd className="truncate text-base font-semibold">
          {destacada.nombre}
          <span className="font-normal text-texto-suave">
            , {destacada.semestre}
          </span>
        </dd>
      </div>
      <dd className="text-lg font-semibold">{nota(destacada.nota)}</dd>
    </div>
  );
}

/**
 * Una lista de barras horizontales: nombre, barra y valor por fila. El valor
 * va escrito, así que la barra no es la única forma de leerlo.
 */
function Barras({
  filas,
  maximo,
}: {
  filas: { nombre: string; valor: number; texto: string }[];
  maximo: number;
}) {
  return (
    <ul className="flex flex-col gap-3.5">
      {filas.map((f, i) => (
        <li
          key={`${i}-${f.nombre}`}
          // Estrecho: nombre y valor en una línea, la barra debajo a lo
          // ancho. Ancho: las tres cosas en una fila, con las barras alineadas.
          className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,10rem)_1fr_3rem]"
        >
          <span className="truncate text-md">{f.nombre}</span>
          <span className="text-right text-md font-semibold tabular-nums sm:order-last">
            {f.texto}
          </span>
          <span
            className="col-span-2 h-2 rounded-full bg-hover sm:col-span-1"
            aria-hidden="true"
          >
            <span
              className="block h-full rounded-full bg-evaluado"
              style={{
                width: `${maximo > 0 ? (Math.min(f.valor, maximo) / maximo) * 100 : 0}%`,
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}
