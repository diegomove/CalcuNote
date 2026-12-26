"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";

import {
  Acciones,
  Boton,
  Campo,
  ComprobacionHumana,
  PanelHoja,
} from "@/components/ui";
import { MAXIMO_DETALLE, MOTIVOS_REPORTE } from "@/domain";
import { reportarPlantilla } from "@/server/moderacion/acciones";

/** «Reportar», al pie de una plantilla (issue #21). */
export function Reportar({ plantillaId }: { plantillaId: string }) {
  const t = useTranslations("Reportar");
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="mt-5 inline-flex min-h-11 items-center text-md text-texto-suave underline-offset-4 hover:underline"
      >
        {t("abrir")}
      </button>
      <PanelHoja
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo={t("titulo")}
      >
        <Formulario
          plantillaId={plantillaId}
          alCerrar={() => setAbierto(false)}
        />
      </PanelHoja>
    </>
  );
}

function Formulario({
  plantillaId,
  alCerrar,
}: {
  plantillaId: string;
  alCerrar: () => void;
}) {
  const t = useTranslations("Reportar");
  const [estado, enviar, enviando] = useActionState(
    reportarPlantilla.bind(null, plantillaId),
    { hecho: false },
  );
  // Controlados: React vacía el formulario tras cada envío, también si falla.
  const [motivo, setMotivo] = useState<string>();
  const [detalle, setDetalle] = useState("");

  if (estado.hecho)
    return (
      <>
        <p role="status" className="text-md">
          {t("hecho")}
        </p>
        <Acciones>
          <Boton onClick={alCerrar}>{t("cerrar")}</Boton>
        </Acciones>
      </>
    );

  return (
    <form action={enviar} noValidate className="flex flex-col gap-4">
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-md font-semibold">{t("motivo")}</legend>
        {MOTIVOS_REPORTE.map((m) => (
          <label key={m} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="motivo"
              value={m}
              checked={motivo === m}
              onChange={() => setMotivo(m)}
              className="size-4.5 accent-accion"
            />
            {t(`motivos.${m}`)}
          </label>
        ))}
      </fieldset>
      <Campo
        id="reporte-detalle"
        name="detalle"
        etiqueta={t("detalle")}
        ayuda={t("detalleAyuda")}
        value={detalle}
        onChange={(e) => setDetalle(e.target.value)}
        maxLength={MAXIMO_DETALLE}
        autoComplete="off"
      />
      <ComprobacionHumana reinicio={estado} />
      {estado.error && !enviando && (
        <p role="alert" className="text-md text-alerta">
          {t(`errores.${estado.error}`)}
        </p>
      )}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" disabled={enviando}>
          {enviando ? t("enviando") : t("enviar")}
        </Boton>
      </Acciones>
    </form>
  );
}
