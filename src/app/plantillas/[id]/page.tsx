import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { Volver } from "@/components/catalogo/lista";
import { RevisarReportes } from "@/components/moderacion/panel";
import {
  EscalaPlantilla,
  EstructuraPlantilla,
} from "@/components/plantilla/estructura";
import { Reportar } from "@/components/plantilla/reportar";
import { reportesDe } from "@/server/moderacion/consultas";
import { obtenerPlantilla } from "@/server/plantillas/consultas";

type Props = PageProps<"/plantillas/[id]">;

const numero = (n: number) => new Intl.NumberFormat("es-ES").format(n);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await obtenerPlantilla((await params).id);
  if (!p) return {};
  const t = await getTranslations("Plantilla");
  const title = `${p.asignatura}, ${p.grado.nombre}, ${p.universidad} · CalcuNote`;
  const description = t("descripcion", {
    asignatura: p.asignatura,
    grado: p.grado.nombre,
    universidad: p.universidad,
  });
  return {
    title,
    description,
    openGraph: { title, description, type: "article", locale: "es_ES" },
  };
}

/** La página pública de una plantilla (issue #18): cómo se evalúa y quién lo dice. */
export default async function PaginaPlantilla({ params }: Props) {
  const p = await obtenerPlantilla((await params).id);
  if (!p) notFound();
  const t = await getTranslations("Plantilla");
  const reportes = await reportesDe(p.id);
  const { creditos } = p.estructura;
  const datos = [
    p.codigo,
    creditos === undefined ? null : t("ects", { ects: numero(creditos) }),
    p.curso,
  ].filter(Boolean);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <Volver
        href={`/catalogo/grados/${p.grado.id}`}
        texto={`${p.grado.nombre}, ${p.universidad}`}
      />
      <h1 className="mt-2 text-xl font-bold tracking-tight break-words">
        {p.asignatura}
      </h1>
      {datos.length > 0 && (
        <p className="mt-1 text-md text-texto-suave">{datos.join(" · ")}</p>
      )}
      <p className="text-md text-texto-suave">
        {p.alias ? t("por", { alias: p.alias }) : t("autorEliminado")}
        {" · "}
        {t("version", { version: p.version })}
      </p>

      {reportes.length > 0 && (
        <RevisarReportes plantillaId={p.id} reportes={reportes} />
      )}

      <section className="mt-8 rounded-panel border border-linea bg-panel px-4.5 py-4">
        <h2 className="mb-3 text-lg font-bold">{t("evaluacion")}</h2>
        <EstructuraPlantilla asignatura={p.estructura} />
      </section>

      <section className="mt-5 rounded-panel border border-linea bg-panel px-4.5 py-4">
        <h2 className="mb-2 text-lg font-bold">{t("escala")}</h2>
        <EscalaPlantilla asignatura={p.estructura} />
      </section>

      <Reportar plantillaId={p.id} />
    </main>
  );
}
