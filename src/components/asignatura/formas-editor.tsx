"use client";

import { useTranslations } from "next-intl";
import { useRef, type KeyboardEvent } from "react";

import { Boton, Campo, unir } from "@/components/ui";

import type {
  CodigoError,
  ErroresBorrador,
  FilaBorrador,
  FormaBorrador,
  FormasBorrador,
  ModoFormas,
} from "./borrador";

/*
 * Formas de evaluar del editor (issue #35): pestañas arriba del todo, una
 * por forma, y una «+» para añadir otra. Con una sola pestaña la asignatura
 * es normal; con dos o más, cada pestaña tiene sus pesos y aquí van también
 * su nombre, sus condiciones y qué forma cuenta.
 */

const MODOS: ModoFormas[] = ["mejor", "elegida", "en_orden"];

/** Id de la pestaña de una forma (sin formas, la única: «unica»). */
export const idPestana = (formaId: string | undefined) =>
  `forma-pestana-${formaId ?? "unica"}`;
export const ID_PANEL = "forma-panel";

/** Errores de una forma: su nombre, el peso de alguna fila o sus condiciones. */
export function tieneErrores(f: FormaBorrador, errores: ErroresBorrador) {
  return Object.keys(errores).some(
    (k) =>
      k.startsWith(`forma.${f.id}.`) ||
      f.condiciones.some((c) => k === `condicion.${c.id}.nota`),
  );
}

export function PestanasFormas({
  formas,
  activa,
  alActivar,
  alAnadir,
  errores,
}: {
  formas: FormasBorrador | undefined;
  activa: FormaBorrador | undefined;
  alActivar: (formaId: string) => void;
  alAnadir: () => void;
  errores: ErroresBorrador;
}) {
  const t = useTranslations("Editor.formas");
  const pestanas = useRef(new Map<string, HTMLButtonElement>());
  const lista = formas?.lista ?? [];

  // Pestañas con flechas, Inicio y Fin (patrón de pestañas de la WAI-ARIA).
  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>) => {
    const indice = activa ? lista.indexOf(activa) : 0;
    const destino = {
      ArrowRight: (indice + 1) % lista.length,
      ArrowLeft: (indice - 1 + lista.length) % lista.length,
      Home: 0,
      End: lista.length - 1,
    }[e.key];
    const siguiente = destino === undefined ? undefined : lista[destino];
    if (!siguiente) return;
    e.preventDefault();
    alActivar(siguiente.id);
    pestanas.current.get(siguiente.id)?.focus();
  };

  const clases = (seleccionada: boolean, conError: boolean) =>
    unir(
      "-mb-px min-h-11 shrink-0 border-b-2 px-3 text-md whitespace-nowrap",
      "transition-colors duration-(--duracion-rapida) ease-salida",
      seleccionada
        ? "border-accion font-bold text-texto"
        : "border-transparent text-texto-suave hover:text-texto",
      conError && "text-alerta",
    );

  return (
    <div className="flex items-end overflow-x-auto border-b border-linea px-4 sm:px-6">
      <div role="tablist" aria-label={t("titulo")} className="flex gap-1">
        {lista.length === 0 ? (
          <button
            type="button"
            role="tab"
            id={idPestana(undefined)}
            aria-selected
            aria-controls={ID_PANEL}
            className={clases(true, false)}
          >
            {t("continua")}
          </button>
        ) : (
          lista.map((f) => {
            const seleccionada = f === activa;
            const conError = tieneErrores(f, errores);
            return (
              <button
                key={f.id}
                ref={(el) => {
                  if (el) pestanas.current.set(f.id, el);
                  else pestanas.current.delete(f.id);
                }}
                type="button"
                role="tab"
                id={idPestana(f.id)}
                aria-selected={seleccionada}
                aria-controls={ID_PANEL}
                tabIndex={seleccionada ? 0 : -1}
                onClick={() => alActivar(f.id)}
                onKeyDown={alTeclear}
                className={clases(seleccionada, conError)}
              >
                {f.nombre.trim() || t("sinNombre")}
                {conError && (
                  <span className="sr-only"> ({t("conErrores")})</span>
                )}
              </button>
            );
          })
        )}
      </div>
      <button
        type="button"
        aria-label={t("anadir")}
        title={t("anadir")}
        onClick={alAnadir}
        className="ml-1 flex size-11 shrink-0 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-texto"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
          <path
            d="M8 3v10M3 8h10"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

type PropsForma = {
  formas: FormasBorrador;
  forma: FormaBorrador;
  /** Todas las filas, para elegir sobre cuál va una condición. */
  filas: FilaBorrador[];
  errores: ErroresBorrador;
  mensaje: (codigo: CodigoError | undefined) => string | undefined;
  alCambiarModo: (modo: ModoFormas) => void;
  alCambiarNombre: (nombre: string) => void;
  alAnadirCondicion: () => void;
  alCambiarCondicion: (
    id: string,
    campos: { elementoId?: string; nota?: string },
  ) => void;
  alQuitarCondicion: (id: string) => void;
};

/** Lo primero de la pestaña: qué forma cuenta, su nombre y sus condiciones. */
export function CabeceraForma({
  formas,
  forma,
  filas,
  errores,
  mensaje,
  alCambiarModo,
  alCambiarNombre,
  alAnadirCondicion,
  alCambiarCondicion,
  alQuitarCondicion,
}: PropsForma) {
  const t = useTranslations("Editor.formas");
  const esUltima = forma === formas.lista.at(-1);

  const opciones = filas.flatMap((f, i) => [
    {
      id: f.id,
      nombre: f.nombre.trim() || t("elementoSinNombre", { n: i + 1 }),
    },
    ...(f.hijos ?? []).map((h, j) => ({
      id: h.id,
      // Dentro de un bloque, con el nombre del bloque para distinguirlo.
      nombre: t("enBloque", {
        elemento: h.nombre.trim() || t("elementoSinNombre", { n: j + 1 }),
        bloque: f.nombre.trim() || t("bloqueSinNombre", { n: i + 1 }),
      }),
    })),
  ]);

  return (
    <div className="flex flex-col gap-5 border-b border-linea pb-6">
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-semibold">{t("modo")}</legend>
        {MODOS.map((modo) => (
          <label key={modo} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name="modo-formas"
              checked={formas.modo === modo}
              onChange={() => alCambiarModo(modo)}
              className="size-4.5 accent-accion"
            />
            {t(`modos.${modo}`)}
          </label>
        ))}
      </fieldset>

      <Campo
        id={`forma-${forma.id}-nombre`}
        etiqueta={t("nombre")}
        value={forma.nombre}
        onChange={(e) => alCambiarNombre(e.target.value)}
        error={mensaje(errores[`forma.${forma.id}.nombre`])}
        autoComplete="off"
        maxLength={120}
      />

      {formas.modo === "en_orden" && (
        <div className="flex flex-col gap-2">
          <h4 className="text-sm font-semibold">{t("seAplicaSi")}</h4>
          {esUltima ? (
            <p className="text-sm text-texto-suave">{t("ultima")}</p>
          ) : (
            <>
              {forma.condiciones.map((c, k) => {
                const error = mensaje(errores[`condicion.${c.id}.nota`]);
                return (
                  <div
                    key={c.id}
                    role="group"
                    aria-label={t("condicion", { n: k + 1 })}
                    className="flex flex-col gap-1"
                  >
                    <div className="grid grid-cols-[minmax(0,1fr)_1.5rem_5.5rem_2.75rem] items-center gap-2">
                      <select
                        aria-label={t("condicionElemento")}
                        value={c.elementoId}
                        onChange={(e) =>
                          alCambiarCondicion(c.id, {
                            elementoId: e.target.value,
                          })
                        }
                        className={entrada(false)}
                      >
                        {opciones.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.nombre}
                          </option>
                        ))}
                      </select>
                      <span aria-hidden="true" className="text-center text-lg">
                        ≥
                      </span>
                      <input
                        aria-label={t("condicionNota")}
                        value={c.nota}
                        onChange={(e) =>
                          alCambiarCondicion(c.id, { nota: e.target.value })
                        }
                        inputMode="decimal"
                        autoComplete="off"
                        aria-invalid={error ? true : undefined}
                        aria-describedby={
                          error ? `condicion-${c.id}-error` : undefined
                        }
                        className={unir(
                          entrada(!!error),
                          "text-right tabular-nums",
                        )}
                      />
                      <BotonQuitar
                        etiqueta={t("quitarCondicion", { n: k + 1 })}
                        alPulsar={() => alQuitarCondicion(c.id)}
                      />
                    </div>
                    {error && (
                      <p
                        id={`condicion-${c.id}-error`}
                        className="text-sm text-alerta"
                      >
                        {error}
                      </p>
                    )}
                  </div>
                );
              })}
              <p className="text-sm text-texto-suave">
                {t("condicionesAyuda")}
              </p>
              <Boton
                variante="anadir"
                className="self-start"
                onClick={alAnadirCondicion}
              >
                {t("anadirCondicion")}
              </Boton>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Al final de la pestaña: cambiar el orden de la forma o quitarla. */
export function AccionesForma({
  primera,
  ultima,
  alMover,
  alQuitar,
}: {
  primera: boolean;
  ultima: boolean;
  alMover: (delta: -1 | 1) => void;
  alQuitar: () => void;
}) {
  const t = useTranslations("Editor.formas");
  return (
    <div className="mt-6 flex flex-wrap gap-3 border-t border-linea pt-6">
      <Boton
        variante="secundario"
        disabled={primera}
        onClick={() => alMover(-1)}
      >
        {t("moverAntes")}
      </Boton>
      <Boton variante="secundario" disabled={ultima} onClick={() => alMover(1)}>
        {t("moverDespues")}
      </Boton>
      <Boton variante="secundario" onClick={alQuitar}>
        {t("quitar")}
      </Boton>
    </div>
  );
}

export const entrada = (invalido: boolean) =>
  unir(
    "h-11 w-full rounded-control border bg-panel px-3 text-base text-texto",
    "transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto",
    invalido ? "border-alerta" : "border-borde-control",
  );

export function BotonQuitar({
  etiqueta,
  alPulsar,
}: {
  etiqueta: string;
  alPulsar: () => void;
}) {
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-label={etiqueta}
      className="flex size-11 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-alerta"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
        <path
          d="M3 4.5h10M6.5 4.5V3h3v1.5M5 4.5l.6 8.5h4.8l.6-8.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
