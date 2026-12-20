import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EditorAsignatura } from "@/components/asignatura/editor-asignatura";
import {
  BotonAnadirAsignatura,
  PanelGuardado,
} from "@/components/asignatura/panel-guardado";
import type { Asignatura } from "@/domain";
import { obtenerSemestre } from "@/server/semestres/consultas";

export async function generateMetadata({
  params,
}: PageProps<"/semestres/[id]">): Promise<Metadata> {
  const semestre = await obtenerSemestre((await params).id);
  return { title: semestre ? `${semestre.nombre} · CalcuNote` : "CalcuNote" };
}

/**
 * La estructura sin las notas: si cambia (al editar la evaluación), el panel
 * se vuelve a montar con los datos nuevos; si solo cambian notas, no.
 */
function firma(a: Asignatura): string {
  // Toda la asignatura (también el bonus, la escala, el objetivo…), sin las
  // notas (también la del bonus) ni la forma elegida, que se cambian desde
  // el propio panel: si entraran, cada cambio volvería a montarlo (y lo
  // cerraría).
  return JSON.stringify(a, (clave, valor: unknown) =>
    clave === "nota" || clave === "elegida" ? undefined : valor,
  );
}

/** Un semestre: sus asignaturas en paneles y el editor para añadir más. */
export default async function PaginaSemestre({
  params,
}: PageProps<"/semestres/[id]">) {
  const { id } = await params;
  const semestre = await obtenerSemestre(id);
  if (!semestre) notFound();
  const t = await getTranslations("Semestre");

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

      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] items-start gap-x-5 gap-y-6">
        {semestre.asignaturas.map((a) => (
          <PanelGuardado
            key={`${a.id}:${firma(a.asignatura)}`}
            id={a.id}
            nombre={a.nombre}
            codigo={a.codigo}
            asignatura={a.asignatura}
          />
        ))}
        <BotonAnadirAsignatura />
      </div>

      {/* El editor lee ?editar= de la dirección (useSearchParams). */}
      <Suspense>
        <EditorAsignatura
          semestreId={semestre.id}
          asignaturas={semestre.asignaturas}
        />
      </Suspense>
    </main>
  );
}
