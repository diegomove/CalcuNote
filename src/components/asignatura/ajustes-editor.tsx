"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { Boton, Campo } from "@/components/ui";
import { convertirNota, formatearNota, type Escala } from "@/domain";

import {
  CLAVES_ESCALA,
  type AjustesBorrador,
  type ClaveEscala,
} from "./ajustes-borrador";
import type { CodigoError, ErroresBorrador } from "./borrador";
import { entrada } from "./formas-editor";

type Props = {
  ajustes: AjustesBorrador;
  /** La escala escrita si es válida; si no, la de antes. */
  escala: Escala;
  errores: ErroresBorrador;
  mensaje: (codigo: CodigoError | undefined) => string | undefined;
  alCambiarEscala: (clave: ClaveEscala) => void;
  alCambiarCampoEscala: (
    campo: "min" | "max" | "aprobado" | "decimales",
    texto: string,
  ) => void;
  alCambiarAjuste: (campo: "objetivo" | "tope", texto: string) => void;
};

/** Escala, nota objetivo y tope, en las opciones avanzadas (issue #8). */
export function AjustesAvanzados({
  ajustes,
  escala,
  errores,
  mensaje,
  alCambiarEscala,
  alCambiarCampoEscala,
  alCambiarAjuste,
}: Props) {
  const t = useTranslations("Editor.ajustes");
  const fmt = (n: number) => formatearNota(n, escala);
  return (
    <section
      aria-labelledby="ajustes-titulo"
      className="mt-6 flex flex-col gap-5 border-t border-linea pt-6"
    >
      <h3 id="ajustes-titulo" className="text-md font-bold">
        {t("titulo")}
      </h3>
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="ajustes-escala"
          className="text-md font-semibold text-texto"
        >
          {t("escala")}
        </label>
        <select
          id="ajustes-escala"
          value={ajustes.escala.clave}
          onChange={(e) => alCambiarEscala(e.target.value as ClaveEscala)}
          className={entrada(false)}
        >
          {CLAVES_ESCALA.map((clave) => (
            <option key={clave} value={clave}>
              {t(`escalas.${clave}`)}
            </option>
          ))}
        </select>
      </div>
      {ajustes.escala.clave === "personalizada" && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["min", "max", "aprobado", "decimales"] as const).map((campo) => (
            <Campo
              key={campo}
              id={`ajustes-escala-${campo}`}
              etiqueta={t(`campos.${campo}`)}
              value={ajustes.escala[campo]}
              onChange={(e) => alCambiarCampoEscala(campo, e.target.value)}
              error={mensaje(errores[`escala.${campo}`])}
              inputMode={campo === "decimales" ? "numeric" : "decimal"}
              autoComplete="off"
            />
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 items-end gap-3">
        <Campo
          id="ajustes-objetivo"
          etiqueta={t("objetivo")}
          value={ajustes.objetivo}
          placeholder={fmt(escala.aprobado)}
          onChange={(e) => alCambiarAjuste("objetivo", e.target.value)}
          error={mensaje(errores.objetivo)}
          inputMode="decimal"
          autoComplete="off"
        />
        <Campo
          id="ajustes-tope"
          etiqueta={t("tope")}
          value={ajustes.tope}
          placeholder={fmt(0.9 * escala.aprobado)}
          onChange={(e) => alCambiarAjuste("tope", e.target.value)}
          error={mensaje(errores.tope)}
          inputMode="decimal"
          autoComplete="off"
        />
      </div>
      <p className="-mt-3 text-sm text-texto-suave">{t("ayuda")}</p>
    </section>
  );
}

/**
 * Ventana que pide confirmar un cambio de escala en una asignatura con
 * notas, que pasarán a la nueva escala en proporción.
 */
export function ConfirmarEscala({
  abierta,
  de,
  a,
  alConfirmar,
  alCancelar,
}: {
  abierta: boolean;
  de: Escala;
  a: Escala;
  alConfirmar: () => void;
  alCancelar: () => void;
}) {
  const t = useTranslations("Editor.ajustes");
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierta && !d.open) d.showModal();
    if (!abierta && d.open) d.close();
  }, [abierta]);
  const rango = (e: Escala) =>
    // Unidos (U+2060) para que «0–20» no se parta entre dos líneas.
    `${formatearNota(e.min, { ...e, decimales: 0 })}\u2060–\u2060${formatearNota(e.max, { ...e, decimales: 0 })}`;
  // Un ejemplo concreto: el aprobado de la escala de antes.
  const ejemplo = de.aprobado;
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirmar-escala-titulo"
      onCancel={(e) => {
        e.preventDefault();
        alCancelar();
      }}
      className="backdrop:bg-black/40 m-auto w-[min(26rem,calc(100vw-2rem))] rounded-panel border border-linea bg-panel p-6 text-texto"
    >
      <h2 id="confirmar-escala-titulo" className="text-lg font-bold">
        {t("confirmarTitulo")}
      </h2>
      <p className="mt-3 text-md">
        {t("confirmarTexto", {
          de: rango(de),
          a: rango(a),
          nota: formatearNota(ejemplo, de),
          convertida: formatearNota(convertirNota(ejemplo, de, a), a),
        })}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Boton onClick={alConfirmar}>{t("confirmar")}</Boton>
        <Boton variante="secundario" onClick={alCancelar}>
          {t("cancelar")}
        </Boton>
      </div>
    </dialog>
  );
}
