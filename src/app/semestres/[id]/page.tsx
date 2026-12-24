import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditorAsignatura } from "@/components/asignatura/editor-asignatura";
import { AsignaturasSemestre } from "@/components/semestres/asignaturas-semestre";
import { aliasParaCabecera } from "@/server/cuenta/consultas";
import { listarMisPlantillas } from "@/server/plantillas/consultas";
import { copiasProponibles } from "@/server/propuestas/consultas";
import { obtenerSemestre } from "@/server/semestres/consultas";

export async function generateMetadata({
  params,
}: PageProps<"/semestres/[id]">): Promise<Metadata> {
  const semestre = await obtenerSemestre((await params).id);
  return { title: semestre ? `${semestre.nombre} · CalcuNote` : "CalcuNote" };
}

/** Un semestre: sus asignaturas en paneles y el editor para añadir más. */
export default async function PaginaSemestre({
  params,
}: PageProps<"/semestres/[id]">) {
  const { id } = await params;
  const semestre = await obtenerSemestre(id);
  if (!semestre) notFound();
  const [t, cuenta, plantillas, proponibles] = await Promise.all([
    getTranslations("Semestre"),
    aliasParaCabecera(),
    listarMisPlantillas(),
    copiasProponibles(semestre.id),
  ]);

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
      >
        {t("volver")}
      </Link>
      <h1 className="mt-2 text-xl font-bold tracking-tight">
        {semestre.nombre}
      </h1>
      {semestre.cursoAcademico && (
        <p className="text-md text-texto-suave tabular-nums">
          {semestre.cursoAcademico}
        </p>
      )}

      {semestre.asignaturas.length === 0 && (
        <p className="mt-2 text-md text-texto-suave">{t("vacio")}</p>
      )}

      <AsignaturasSemestre
        semestreId={semestre.id}
        asignaturas={semestre.asignaturas}
      />

      {/* El editor lee ?editar= de la dirección (useSearchParams). */}
      <Suspense>
        <EditorAsignatura
          semestreId={semestre.id}
          asignaturas={semestre.asignaturas}
          publicar={{
            alias: cuenta.conCuenta ? cuenta.alias : null,
            conCuenta: cuenta.conCuenta,
            curso: semestre.cursoAcademico ?? "",
            plantillas,
            proponibles,
          }}
        />
      </Suspense>
    </main>
  );
}
