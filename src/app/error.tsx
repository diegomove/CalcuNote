"use client"; // Las páginas de error de Next son componentes de cliente.

import { useTranslations } from "next-intl";
import { useEffect } from "react";

import { Boton } from "@/components/ui";
import { avisarError } from "@/observabilidad/navegador";

/**
 * Se muestra si una página falla en el servidor (por ejemplo, Supabase no
 * responde). Sustituye a la página de error de Next, que sale en inglés.
 */
export default function ErrorDePagina({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const t = useTranslations("Error");

  useEffect(() => {
    console.error(error);
    avisarError(error);
  }, [error]);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-8 sm:px-8 sm:pt-12">
      <h1 className="text-xl font-bold tracking-tight">{t("titulo")}</h1>
      <p className="mt-2 text-md text-texto-suave">{t("texto")}</p>
      <Boton onClick={() => retry()} className="mt-6">
        {t("reintentar")}
      </Boton>
    </main>
  );
}
