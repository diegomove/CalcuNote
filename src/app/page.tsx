import { getTranslations } from "next-intl/server";

import { FilaSemestre } from "@/components/semestres/fila-semestre";
import { NuevoSemestre } from "@/components/semestres/formulario-semestre";
import { EnlaceBoton } from "@/components/ui";
import { listarSemestres } from "@/server/semestres/consultas";

/** Inicio: los semestres del usuario y el botón para crear otro. */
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
            <FilaSemestre key={s.id} semestre={s} />
          ))}
        </ul>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <NuevoSemestre />
        {semestres.length > 0 && (
          <EnlaceBoton href="/carrera">{t("carrera")}</EnlaceBoton>
        )}
      </div>
    </main>
  );
}
