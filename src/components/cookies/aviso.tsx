"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";

import { apagar } from "@/analitica/medir";
import { Boton } from "@/components/ui";
import { responderCookies } from "@/server/cookies/acciones";

/** Los dos iguales: rechazar tiene que ser tan fácil como aceptar (AEPD). */
function Respuestas({ actual }: { actual?: "si" | "no" }) {
  const t = useTranslations("Cookies");
  const [fallo, setFallo] = useState(false);
  const [ocupado, empezar] = useTransition();
  const responder = (acepta: boolean) =>
    empezar(async () => {
      setFallo(false);
      try {
        const retira = !acepta && actual === "si";
        if (retira) await apagar();
        await responderCookies(acepta);
        // Recargar quita PostHog de la página; al volver, `SinAnalitica`
        // borra lo que haya dejado.
        if (retira) window.location.reload();
      } catch {
        setFallo(true);
      }
    });
  return (
    <>
      {fallo && (
        <p role="alert" className="text-md text-alerta">
          {t("error")}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        {([false, true] as const).map((acepta) => (
          <Boton
            key={String(acepta)}
            variante="secundario"
            disabled={ocupado || actual === (acepta ? "si" : "no")}
            onClick={() => responder(acepta)}
          >
            {t(acepta ? "aceptar" : "rechazar")}
          </Boton>
        ))}
      </div>
    </>
  );
}

/**
 * El aviso de la primera visita (issue #22). Se queda abajo hasta que se
 * responde, sin impedir usar la app; al final de la página no tapa nada.
 */
export function AvisoCookies() {
  const t = useTranslations("Cookies");
  return (
    <section
      aria-label={t("pregunta")}
      className="sticky bottom-0 z-20 border-t border-linea bg-panel"
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-3 px-4 py-4 sm:px-8">
        <div>
          <h2 className="text-base font-bold">{t("pregunta")}</h2>
          <p className="mt-1 text-md">
            {t("aviso")}{" "}
            <Link
              href="/cookies"
              className="text-enlace underline underline-offset-4"
            >
              {t("masInformacion")}
            </Link>
          </p>
        </div>
        <Respuestas />
      </div>
    </section>
  );
}

/** En la página de cookies: lo que se eligió, y cambiarlo. */
export function CambiarCookies({ actual }: { actual: "si" | "no" }) {
  const t = useTranslations("Cookies");
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="text-md font-semibold">
        {t(actual === "si" ? "hasAceptado" : "hasRechazado")}
      </p>
      <Respuestas actual={actual} />
    </div>
  );
}
