import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Volver } from "@/components/catalogo/lista";
import {
  EscalaPlantilla,
  EstructuraPlantilla,
} from "@/components/plantilla/estructura";
import { ListaCambios } from "@/components/plantilla/propuestas";
import { ResolverPropuesta } from "@/components/plantilla/resolver-propuesta";
import { diferencias } from "@/domain";
import { obtenerPropuesta } from "@/server/propuestas/consultas";

type Props = PageProps<"/propuestas/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await obtenerPropuesta((await params).id);
  return p
    ? { title: `${p.asignatura} · CalcuNote`, robots: { index: false } }
    : {};
}

/**
 * Una propuesta de cambio (issue #67): qué cambia respecto a la versión
 * actual y cómo quedaría. Solo la ven el autor de la plantilla y quien la hizo.
 */
export default async function PaginaPropuesta({ params }: Props) {
  const p = await obtenerPropuesta((await params).id);
  if (!p) notFound();
  const t = await getTranslations("Propuestas");
  const pendiente = p.estado === "pendiente";
  const panel = "mt-5 rounded-panel border border-linea bg-panel px-4.5 py-4";

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <Volver href="/cuenta" texto={t("volver")} />
      <h1 className="mt-2 text-xl font-bold tracking-tight break-words">
        {t("titulo", { asignatura: p.asignatura })}
      </h1>
      <p className="mt-1 text-md break-words text-texto-suave">
        {p.grado}, {p.universidad}
        <br />
        {p.soyAutor && p.alias
          ? t("de", { alias: p.alias })
          : t(`estados.${p.estado}`)}
      </p>
      <Link
        href={`/plantillas/${p.plantillaId}`}
        className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
      >
        {t("verPlantilla")}
      </Link>
      {p.mensaje && (
        <blockquote className="mt-2 border-l-2 border-linea pl-3 text-md break-words">
          {p.mensaje}
        </blockquote>
      )}
      {!pendiente && p.soyAutor && (
        <p role="status" className="mt-3 text-md font-semibold">
          {p.versionPublicada
            ? t("publicada", { version: p.versionPublicada })
            : t("estados.rechazada")}
        </p>
      )}

      {p.evaluacion ? (
        <>
          <section aria-label={t("queCambia")} className={panel}>
            <h2 className="mb-2 text-lg font-bold">{t("queCambia")}</h2>
            {pendiente && p.versionBase < p.versionComparada && (
              <p className="mb-2 text-md text-alerta">
                {t("anticuada", {
                  base: p.versionBase,
                  actual: p.versionComparada,
                })}
              </p>
            )}
            <ListaCambios
              cambios={diferencias(
                p.evaluacion.comparada,
                p.evaluacion.propuesta,
              )}
            />
          </section>
          <section aria-label={t("comoQueda")} className={panel}>
            <h2 className="mb-3 text-lg font-bold">{t("comoQueda")}</h2>
            <EstructuraPlantilla asignatura={p.evaluacion.propuesta} />
            <div className="mt-3 border-t border-linea pt-3">
              <EscalaPlantilla asignatura={p.evaluacion.propuesta} />
            </div>
          </section>
        </>
      ) : (
        <p className="mt-5 text-md text-texto-suave">{t("ilegible")}</p>
      )}

      {pendiente && (
        <ResolverPropuesta
          id={p.id}
          soyAutor={p.soyAutor}
          version={p.versionComparada}
          aceptable={p.evaluacion !== null}
        />
      )}
    </main>
  );
}
