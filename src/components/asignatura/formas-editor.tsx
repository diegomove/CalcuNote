"use client";

import { useTranslations } from "next-intl";
import { useRef, type KeyboardEvent } from "react";

import { Boton, Campo, unir } from "@/components/ui";

import type {
  Borrador,
  CodigoError,
  ErroresBorrador,
  FilaBorrador,
  FormaBorrador,
  FormasBorrador,
  ModoFormas,
} from "./borrador";
import {
  activarFormas,
  anadirCondicion,
  anadirForma,
  cambiarCondicion,
  cambiarForma,
  cambiarModo,
  cambiarPeso,
  desactivarFormas,
  moverForma,
  quitarCondicion,
  quitarForma,
} from "./formas";

const MODOS: ModoFormas[] = ["mejor", "elegida", "en_orden"];

type Props = {
  /** null: la asignatura entera; si no, el id del bloque. */
  nivel: string | null;
  /** Nombre del bloque, para el título (sin él, es la asignatura entera). */
  nombreBloque?: string;
  formas: FormasBorrador | undefined;
  /** Elementos del nivel: los que pesan en cada forma. */
  elementos: FilaBorrador[];
  cambiar: (f: (b: Borrador) => Borrador) => void;
  /** Forma cuya pestaña está abierta (si no existe, la primera). */
  activa: string | undefined;
  alActivar: (formaId: string) => void;
  errores: ErroresBorrador;
  limpiar: (...claves: string[]) => void;
  mensaje: (
    codigo: CodigoError | undefined,
    campo?: string,
  ) => string | undefined;
  nuevoId: () => string;
};

/**
 * "Formas de evaluar" del editor (issue #35): varias fórmulas para la misma
 * asignatura o para un bloque, una pestaña por forma, y cómo se decide cuál
 * cuenta.
 */
export function FormasEditor({
  nivel,
  nombreBloque,
  formas,
  elementos,
  cambiar,
  activa,
  alActivar,
  errores,
  limpiar,
  mensaje,
  nuevoId,
}: Props) {
  const t = useTranslations("Editor.formas");
  const pestanas = useRef(new Map<string, HTMLButtonElement>());
  // Ids del DOM únicos aunque haya varias secciones (la raíz y cada bloque).
  const sufijo = nivel ?? "raiz";
  const titulo =
    nombreBloque === undefined
      ? t("titulo")
      : t("tituloBloque", { bloque: nombreBloque.trim() || t("elBloque") });
  const ayuda = nombreBloque === undefined ? t("ayuda") : t("ayudaBloque");

  if (!formas) {
    return (
      <section aria-labelledby={`formas-titulo-${sufijo}`} className="mt-6">
        <h4 id={`formas-titulo-${sufijo}`} className="text-md font-bold">
          {titulo}
        </h4>
        <p className="mt-1 text-sm text-texto-suave">{ayuda}</p>
        <Boton
          variante="anadir"
          className="mt-3"
          onClick={() => {
            const ids = [nuevoId(), nuevoId()];
            cambiar((b) =>
              activarFormas(b, nivel, () => ids.shift() ?? nuevoId()),
            );
          }}
        >
          {t("usar")}
        </Boton>
      </section>
    );
  }

  const lista = formas.lista;
  const forma = lista.find((f) => f.id === activa) ?? lista[0];
  if (!forma) return null;
  const indice = lista.indexOf(forma);
  const esUltima = indice === lista.length - 1;
  const conCondiciones = formas.modo === "en_orden";

  const tieneErrores = (f: FormaBorrador) =>
    Object.keys(errores).some(
      (k) =>
        k.startsWith(`forma.${f.id}.`) ||
        f.condiciones.some((c) => k.startsWith(`condicion.${c.id}.`)),
    );
  const etiqueta = (f: FormaBorrador, i: number) =>
    `${i + 1} · ${f.nombre.trim() || t("sinNombre")}`;

  // Pestañas con flechas, Inicio y Fin (patrón de pestañas de la WAI-ARIA).
  const alTeclear = (e: KeyboardEvent<HTMLButtonElement>) => {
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

  const entrada = (invalido: boolean) =>
    unir(
      "h-11 w-full rounded-control border bg-panel px-3 text-base text-texto",
      "transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto",
      invalido ? "border-alerta" : "border-borde-control",
    );

  return (
    <section
      aria-labelledby={`formas-titulo-${sufijo}`}
      className="mt-6 flex flex-col gap-5"
    >
      <div>
        <h4 id={`formas-titulo-${sufijo}`} className="text-md font-bold">
          {titulo}
        </h4>
        <p className="mt-1 text-sm text-texto-suave">{ayuda}</p>
      </div>

      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-semibold">{t("modo")}</legend>
        {MODOS.map((modo) => (
          <label key={modo} className="flex min-h-11 items-center gap-3">
            <input
              type="radio"
              name={`modo-formas-${sufijo}`}
              checked={formas.modo === modo}
              onChange={() => cambiar((b) => cambiarModo(b, nivel, modo))}
              className="size-4.5 accent-accion"
            />
            {t(`modos.${modo}`)}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-4">
        <div className="flex items-end gap-1 overflow-x-auto border-b border-linea">
          <div role="tablist" aria-label={titulo} className="flex gap-1">
            {lista.map((f, i) => {
              const seleccionada = f === forma;
              return (
                <button
                  key={f.id}
                  ref={(el) => {
                    if (el) pestanas.current.set(f.id, el);
                    else pestanas.current.delete(f.id);
                  }}
                  type="button"
                  role="tab"
                  id={`forma-pestana-${f.id}`}
                  aria-selected={seleccionada}
                  aria-controls={`forma-panel-${sufijo}`}
                  tabIndex={seleccionada ? 0 : -1}
                  onClick={() => alActivar(f.id)}
                  onKeyDown={alTeclear}
                  className={unir(
                    "-mb-px min-h-11 border-b-2 px-3 text-md whitespace-nowrap",
                    seleccionada
                      ? "border-accion font-bold text-texto"
                      : "border-transparent text-texto-suave hover:text-texto",
                    tieneErrores(f) && "text-alerta",
                  )}
                >
                  {etiqueta(f, i)}
                  {tieneErrores(f) && (
                    <span className="sr-only"> ({t("conErrores")})</span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label={t("anadir")}
            onClick={() => {
              const id = nuevoId();
              cambiar((b) => anadirForma(b, nivel, () => id));
              alActivar(id);
            }}
            className="flex size-11 shrink-0 items-center justify-center rounded-control text-texto-suave hover:bg-hover hover:text-texto"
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

        <div
          role="tabpanel"
          id={`forma-panel-${sufijo}`}
          aria-labelledby={`forma-pestana-${forma.id}`}
          className="flex flex-col gap-5"
        >
          <Campo
            id={`forma-${forma.id}-nombre`}
            etiqueta={t("nombre")}
            ayuda={t("nombreAyuda")}
            value={forma.nombre}
            onChange={(e) => {
              const nombre = e.target.value;
              cambiar((b) => cambiarForma(b, forma.id, { nombre }));
              limpiar(`forma.${forma.id}.nombre`);
            }}
            error={mensaje(errores[`forma.${forma.id}.nombre`])}
            autoComplete="off"
            maxLength={120}
          />

          {conCondiciones && (
            <div className="flex flex-col gap-2">
              <h5 className="text-sm font-semibold">{t("seAplicaSi")}</h5>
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
                            onChange={(e) => {
                              const elementoId = e.target.value;
                              cambiar((b) =>
                                cambiarCondicion(b, c.id, { elementoId }),
                              );
                            }}
                            className={entrada(false)}
                          >
                            {elementos.map((el, j) => (
                              <option key={el.id} value={el.id}>
                                {el.nombre.trim() ||
                                  t("elementoSinNombre", { n: j + 1 })}
                              </option>
                            ))}
                          </select>
                          <span
                            aria-hidden="true"
                            className="text-center text-lg"
                          >
                            ≥
                          </span>
                          <input
                            aria-label={t("condicionNota")}
                            value={c.nota}
                            onChange={(e) => {
                              const nota = e.target.value;
                              cambiar((b) =>
                                cambiarCondicion(b, c.id, { nota }),
                              );
                              limpiar(`condicion.${c.id}.nota`);
                            }}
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
                            alPulsar={() => {
                              cambiar((b) => quitarCondicion(b, c.id));
                              limpiar(`condicion.${c.id}.nota`);
                            }}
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
                    onClick={() => {
                      const id = nuevoId();
                      cambiar((b) => anadirCondicion(b, forma.id, () => id));
                    }}
                  >
                    {t("anadirCondicion")}
                  </Boton>
                </>
              )}
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h5 className="text-sm font-semibold">{t("pesos")}</h5>
            {elementos.map((el, j) => {
              const id = `forma-${forma.id}-peso-${el.id}`;
              const error = mensaje(
                errores[`forma.${forma.id}.${el.id}`],
                "peso",
              );
              return (
                <div key={el.id} className="flex flex-col gap-1">
                  <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-2">
                    <label htmlFor={id} className="truncate">
                      {el.nombre.trim() || t("elementoSinNombre", { n: j + 1 })}
                    </label>
                    <div className="relative">
                      <input
                        id={id}
                        value={forma.pesos[el.id] ?? ""}
                        onChange={(e) => {
                          const peso = e.target.value;
                          cambiar((b) => cambiarPeso(b, forma.id, el.id, peso));
                          limpiar(`forma.${forma.id}.${el.id}`);
                        }}
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `${id}-error` : undefined}
                        className={unir(
                          entrada(!!error),
                          "pr-8 text-right tabular-nums",
                        )}
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-texto-suave"
                      >
                        %
                      </span>
                    </div>
                  </div>
                  {error && (
                    <p id={`${id}-error`} className="text-sm text-alerta">
                      {error}
                    </p>
                  )}
                </div>
              );
            })}
            <p className="text-sm text-texto-suave">{t("pesosAyuda")}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Boton
              variante="secundario"
              disabled={indice === 0}
              onClick={() => cambiar((b) => moverForma(b, forma.id, -1))}
            >
              {t("moverAntes")}
            </Boton>
            <Boton
              variante="secundario"
              disabled={esUltima}
              onClick={() => cambiar((b) => moverForma(b, forma.id, 1))}
            >
              {t("moverDespues")}
            </Boton>
            {lista.length > 1 && (
              <Boton
                variante="secundario"
                onClick={() => cambiar((b) => quitarForma(b, forma.id))}
              >
                {t("quitar")}
              </Boton>
            )}
          </div>
        </div>
      </div>

      <Boton
        variante="anadir"
        className="self-start"
        onClick={() => cambiar((b) => desactivarFormas(b, nivel))}
      >
        {t("dejarDeUsar")}
      </Boton>
    </section>
  );
}

function BotonQuitar({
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
