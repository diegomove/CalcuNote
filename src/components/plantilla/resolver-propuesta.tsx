"use client";

import { useTranslations } from "next-intl";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

import { Boton } from "@/components/ui";
import {
  resolverPropuesta,
  retirarPropuesta,
  type ResultadoResolver,
} from "@/server/propuestas/acciones";

/**
 * Los botones de una propuesta pendiente (issue #67): el autor la acepta o la
 * rechaza; quien la hizo la retira.
 */
export function ResolverPropuesta({
  id,
  soyAutor,
  version,
  aceptable,
}: {
  id: string;
  soyAutor: boolean;
  /** Con la que se ha comparado: solo se acepta sobre ella. */
  version: number;
  /** Mal formada, solo se puede rechazar. */
  aceptable: boolean;
}) {
  const t = useTranslations("Propuestas");
  const [error, setError] =
    useState<Extract<ResultadoResolver, { ok: false }>["error"]>();
  const [ocupado, empezar] = useTransition();
  const hacer = (accion: () => Promise<ResultadoResolver>) => {
    setError(undefined);
    empezar(async () => {
      const r = await accion().catch((e): ResultadoResolver => {
        // Volver a la cuenta llega como un error: ese lo maneja Next.
        unstable_rethrow(e);
        return { ok: false, error: "guardar" };
      });
      if (!r.ok) setError(r.error);
    });
  };
  return (
    <div className="mt-5 flex flex-col gap-3">
      {error && (
        <p role="alert" className="text-md text-alerta">
          {t(`erroresResolver.${error}`)}
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        {soyAutor ? (
          <>
            {aceptable && (
              <Boton
                variante="publicar"
                disabled={ocupado}
                onClick={() =>
                  hacer(() => resolverPropuesta(id, true, version))
                }
              >
                {t("aceptar", { version: version + 1 })}
              </Boton>
            )}
            <Boton
              variante="secundario"
              disabled={ocupado}
              onClick={() => hacer(() => resolverPropuesta(id, false, version))}
            >
              {t("rechazar")}
            </Boton>
          </>
        ) : (
          <Boton
            variante="secundario"
            disabled={ocupado}
            onClick={() => hacer(() => retirarPropuesta(id))}
          >
            {t("retirar")}
          </Boton>
        )}
      </div>
    </div>
  );
}
