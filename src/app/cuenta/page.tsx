import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

import {
  BotonCerrarSesion,
  BotonGoogle,
  BotonGoogleOficial,
  ElegirAlias,
  EntrarConEmail,
  PreguntaTraspaso,
} from "@/components/cuenta/cuenta";
import { MisDatos } from "@/components/cuenta/mis-datos";
import { MisPlantillas } from "@/components/plantilla/mis-plantillas";
import { ListaPropuestas } from "@/components/plantilla/propuestas";
import { sugerirAlias } from "@/domain";
import { leerCuenta, semestresParaTraer } from "@/server/cuenta/consultas";
import { leerEntorno } from "@/server/entorno";
import { listarMisPlantillas } from "@/server/plantillas/consultas";
import { listarPropuestas } from "@/server/propuestas/consultas";
import { listarSemestres } from "@/server/semestres/consultas";
import { haySesion } from "@/server/supabase";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Cuenta");
  return { title: t("titulo") };
}

/**
 * La cuenta (issue #13). Sin cuenta real: entrar con Google, conservando lo
 * apuntado. Con cuenta: el alias (se elige al llegar) y cerrar sesión.
 */
export default async function PaginaCuenta({
  searchParams,
}: PageProps<"/cuenta">) {
  const t = await getTranslations("Cuenta");
  const { error, borrada } = await searchParams;
  const cuenta = await leerCuenta();
  const paraTraer = cuenta.tipo === "real" ? await semestresParaTraer() : 0;
  const [plantillas, semestres, propuestas] =
    cuenta.tipo === "real"
      ? await Promise.all([
          listarMisPlantillas(),
          listarSemestres(),
          listarPropuestas(),
        ])
      : [[], [], []];
  // El botón oficial de Google si hay cliente de Google (staging, producción);
  // si no (en local y en la CI), por redirección (ADR-0019).
  const { GOOGLE_CLIENT_ID } = leerEntorno();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <Link
        href="/"
        className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
      >
        {t("volver")}
      </Link>
      <h1 className="mt-3 text-xl font-bold tracking-tight">{t("titulo")}</h1>

      {error && (
        <p role="alert" className="mt-4 text-md text-alerta">
          {t(
            error === "enlace"
              ? "errorEnlace"
              : error === "descarga"
                ? "errorDescarga"
                : "errorGoogle",
          )}
        </p>
      )}

      {borrada && cuenta.tipo === "sin_cuenta" && (
        <p role="status" className="mt-4 text-md font-semibold">
          {t("datos.borrada")}
        </p>
      )}

      {cuenta.tipo === "sin_cuenta" ? (
        <div className="mt-4 flex flex-col gap-6">
          <p className="text-md text-texto-suave">{t("explicacion")}</p>
          {GOOGLE_CLIENT_ID ? (
            <BotonGoogleOficial clientId={GOOGLE_CLIENT_ID} />
          ) : (
            <BotonGoogle />
          )}
          <EntrarConEmail />
        </div>
      ) : (
        <>
          <dl className="mt-6 flex flex-col border-t border-linea">
            <div className="flex min-h-14 items-center justify-between gap-4 border-b border-linea py-2">
              <dt className="text-md text-texto-suave">{t("alias")}</dt>
              <dd className="flex min-w-0 items-center gap-1">
                <span className="truncate font-semibold">
                  {cuenta.alias ?? "—"}
                </span>
                <ElegirAlias
                  actual={cuenta.alias}
                  sugerencia={sugerirAlias()}
                  abiertoAlEmpezar={cuenta.alias === null && paraTraer === 0}
                />
              </dd>
            </div>
            {cuenta.email && (
              <div className="flex min-h-14 items-center justify-between gap-4 border-b border-linea py-2">
                <dt className="text-md text-texto-suave">{t("correo")}</dt>
                <dd className="min-w-0 truncate">{cuenta.email}</dd>
              </div>
            )}
          </dl>
          {plantillas.length > 0 && (
            <MisPlantillas plantillas={plantillas} semestres={semestres} />
          )}
          <ListaPropuestas propuestas={propuestas} />
          <div className="mt-8">
            <BotonCerrarSesion />
          </div>
          {paraTraer > 0 && <PreguntaTraspaso semestres={paraTraer} />}
        </>
      )}
      {/* También sin registrarse: lo apuntado está guardado igual. */}
      {(cuenta.tipo === "real" || (await haySesion())) && (
        <MisDatos conCuenta={cuenta.tipo === "real"} />
      )}
    </main>
  );
}
