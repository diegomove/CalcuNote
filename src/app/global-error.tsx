"use client";

import { useEffect } from "react";

import { Boton } from "@/components/ui";
import { avisarError } from "@/observabilidad/navegador";

import mensajes from "../../messages/es.json";

import "./globals.css";

/**
 * Si falla el propio layout. Sustituye a toda la página, así que no hay
 * next-intl: los textos se leen del archivo.
 */
export default function ErrorGlobal({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    avisarError(error);
  }, [error]);
  const t = mensajes.Error;
  return (
    <html lang="es" className="h-full font-sans antialiased">
      <body>
        <main className="mx-auto w-full max-w-2xl px-4 pt-8 sm:px-8 sm:pt-12">
          <h1 className="text-xl font-bold tracking-tight">{t.titulo}</h1>
          <p className="mt-2 text-md text-texto-suave">{t.texto}</p>
          <Boton onClick={() => retry()} className="mt-6">
            {t.reintentar}
          </Boton>
        </main>
      </body>
    </html>
  );
}
