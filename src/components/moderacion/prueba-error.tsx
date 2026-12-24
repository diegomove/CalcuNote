"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Boton } from "@/components/ui";
import { errorDePrueba } from "@/server/moderacion/prueba-error";

/** Los datos son inventados: en Sentry tienen que salir tachados. */
export function PruebaError() {
  const t = useTranslations("Moderacion");
  const [falla, setFalla] = useState(false);
  if (falla)
    throw new Error(
      "Error de prueba en el navegador: ana@ejemplo.test tiene un 7,77",
    );
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col items-start gap-4 px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <h1 className="text-xl font-bold tracking-tight">{t("pruebaError")}</h1>
      <Boton onClick={() => setFalla(true)}>{t("pruebaNavegador")}</Boton>
      <Boton variante="secundario" onClick={() => errorDePrueba()}>
        {t("pruebaServidor")}
      </Boton>
    </main>
  );
}
