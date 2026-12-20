import { getTranslations } from "next-intl/server";
import Link from "next/link";

/** Página no encontrada (o de otra persona: para quien pregunta, no existe). */
export default async function NoEncontrada() {
  const t = await getTranslations("NoEncontrada");
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-8 sm:px-8 sm:pt-12">
      <h1 className="text-xl font-bold tracking-tight">{t("titulo")}</h1>
      <p className="mt-2 text-md text-texto-suave">{t("texto")}</p>
      <Link
        href="/"
        className="mt-4 inline-flex min-h-11 items-center text-md font-semibold text-enlace underline-offset-4 hover:underline"
      >
        {t("volver")}
      </Link>
    </main>
  );
}
