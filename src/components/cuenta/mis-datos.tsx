"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId, useState } from "react";

import {
  Acciones,
  Boton,
  Campo,
  CampoSelector,
  PanelHoja,
} from "@/components/ui";
import { borrarCuenta } from "@/server/cuenta/acciones";

const FORMATOS = ["xlsx", "csv", "json"] as const;

/** Descargar los datos propios y borrar la cuenta (issue #23). */
export function MisDatos({ conCuenta }: { conCuenta: boolean }) {
  const t = useTranslations("Cuenta.datos");
  const [panel, setPanel] = useState<"descargar" | "borrar" | null>(null);
  const cerrar = () => setPanel(null);
  const borrar = t(conCuenta ? "borrarCuenta" : "borrarTodo");
  return (
    <section aria-label={t("titulo")} className="mt-12">
      <h2 className="text-lg font-bold">{t("titulo")}</h2>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <Boton variante="secundario" onClick={() => setPanel("descargar")}>
          {t("descargar")}
        </Boton>
        <Boton variante="secundario" onClick={() => setPanel("borrar")}>
          {borrar}
        </Boton>
      </div>
      <PanelHoja
        abierto={panel === "descargar"}
        alCerrar={cerrar}
        titulo={t("descargar")}
      >
        <Descargar alCerrar={cerrar} />
      </PanelHoja>
      <PanelHoja abierto={panel === "borrar"} alCerrar={cerrar} titulo={borrar}>
        <Borrar
          conCuenta={conCuenta}
          alCerrar={cerrar}
          alDescargar={() => setPanel("descargar")}
        />
      </PanelHoja>
    </section>
  );
}

function Descargar({ alCerrar }: { alCerrar: () => void }) {
  const t = useTranslations("Cuenta.datos");
  const id = useId();
  const [formato, setFormato] = useState<(typeof FORMATOS)[number]>("xlsx");
  const selector = (
    nombre: string,
    etiqueta: string,
    opciones: Record<string, string>,
  ) => (
    <CampoSelector
      id={`${id}-${nombre}`}
      name={nombre}
      etiqueta={etiqueta}
      opciones={Object.entries(opciones).map(([valor, texto]) => ({
        valor,
        texto,
      }))}
    />
  );
  return (
    // Un formulario normal: el navegador descarga el archivo sin salir de aquí.
    <form action="/api/mis-datos" className="flex flex-col gap-4">
      <fieldset>
        <legend className="sr-only">{t("formato")}</legend>
        {FORMATOS.map((f) => (
          <label
            key={f}
            className="flex min-h-14 cursor-pointer items-center gap-3 border-b border-linea py-2"
          >
            <input
              type="radio"
              name="formato"
              value={f}
              checked={formato === f}
              onChange={() => setFormato(f)}
              className="size-5 shrink-0 accent-accion"
            />
            <span>
              <span className="block text-md font-semibold">
                {t(`${f}.nombre`)}
              </span>
              <span className="block text-sm text-texto-suave">
                {t(`${f}.que`)}
              </span>
            </span>
          </label>
        ))}
      </fieldset>
      {formato === "csv" && (
        <>
          {selector("contenido", t("contenido.titulo"), {
            notas: t("contenido.notas"),
            asignaturas: t("contenido.asignaturas"),
            semestres: t("contenido.semestres"),
            carreras: t("contenido.carreras"),
          })}
          {selector("separador", t("separador.titulo"), {
            punto_y_coma: t("separador.punto_y_coma"),
            coma: t("separador.coma"),
            tabulador: t("separador.tabulador"),
          })}
          {selector("decimales", t("decimales.titulo"), {
            coma: t("decimales.coma"),
            punto: t("decimales.punto"),
          })}
        </>
      )}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cerrar")}
        </Boton>
        <Boton type="submit">{t("bajar")}</Boton>
      </Acciones>
    </form>
  );
}

function Borrar({
  conCuenta,
  alCerrar,
  alDescargar,
}: {
  conCuenta: boolean;
  alCerrar: () => void;
  alDescargar: () => void;
}) {
  const t = useTranslations("Cuenta.datos");
  const id = useId();
  const [estado, borrar, borrando] = useActionState(borrarCuenta, {});
  return (
    <form action={borrar} className="flex flex-col gap-4">
      <p className="text-md">{t(conCuenta ? "avisoCuenta" : "avisoTodo")}</p>
      {conCuenta && <p className="text-md">{t("avisoPlantillas")}</p>}
      <button
        type="button"
        onClick={alDescargar}
        className="inline-flex min-h-11 items-center self-start text-md font-semibold text-enlace underline-offset-4 hover:underline"
      >
        {t("descargarAntes")}
      </button>
      <Campo
        id={id}
        name="confirmacion"
        etiqueta={t("confirmar", { palabra: t("palabra") })}
        autoComplete="off"
        autoCapitalize="characters"
        error={
          estado.error &&
          t(`errores.${estado.error}`, { palabra: t("palabra") })
        }
      />
      <Acciones>
        <Boton variante="secundario" disabled={borrando} onClick={alCerrar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" variante="peligro" disabled={borrando}>
          {t(borrando ? "borrando" : "borrar")}
        </Boton>
      </Acciones>
    </form>
  );
}
