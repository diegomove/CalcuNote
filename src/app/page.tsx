import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { FormularioSemestre } from "@/components/semestres/formulario-semestre";
import { listarSemestres } from "@/server/semestres/consultas";

/** Inicio: los semestres del usuario y el formulario para crear otro. */
export default async function Inicio() {
  const t = await getTranslations("Semestres");
  const semestres = await listarSemestres();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      <h1 className="text-xl font-bold tracking-tight">{t("titulo")}</h1>

      {semestres.length === 0 ? (
        <p className="mt-2 text-md text-texto-suave">{t("vacio")}</p>
      ) : (
        <ul className="mt-6 border-t border-linea" aria-label={t("titulo")}>
          {semestres.map((s) => (
            <li key={s.id} className="border-b border-linea">
              <Link
                href={`/semestres/${s.id}`}
                className="flex min-h-14 items-baseline justify-between gap-4 px-1 py-3 transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover"
              >
                <span className="text-base font-semibold">{s.nombre}</span>
                {s.cursoAcademico && (
                  <span className="text-sm text-texto-suave tabular-nums">
                    {s.cursoAcademico}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section aria-labelledby="nuevo-semestre" className="mt-10">
        <h2 id="nuevo-semestre" className="mb-4 text-lg font-bold">
          {t("nuevo")}
        </h2>
        <FormularioSemestre />
      </section>
    </main>
  );
}
