import type { ComponentProps } from "react";

import { unir } from "./unir";

type PropsCampo = Omit<ComponentProps<"input">, "id"> & {
  /** Obligatorio: une la etiqueta, la ayuda y el error con el campo. */
  id: string;
  etiqueta: string;
  ayuda?: string;
  error?: string;
  /** Para notas y pesos: cifras en Chivo Mono y teclado numérico en el móvil. */
  numerico?: boolean;
};

/**
 * Campo de texto con su etiqueta. La ayuda y el error se anuncian con el
 * campo (`aria-describedby`), y el error no depende solo del color: lleva texto.
 */
export function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  numerico = false,
  className,
  ...props
}: PropsCampo) {
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;

  return (
    <div className={unir("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-md font-semibold text-texto">
        {etiqueta}
      </label>
      <input
        id={id}
        inputMode={numerico ? "decimal" : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={
          [idAyuda, idError].filter(Boolean).join(" ") || undefined
        }
        className={unir(
          "min-h-11 rounded-control border bg-panel px-3 text-base text-texto placeholder:text-texto-suave",
          "transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto",
          error ? "border-alerta" : "border-borde-control",
          numerico && "font-mono",
        )}
        {...props}
      />
      {ayuda && (
        <p id={idAyuda} className="text-sm text-texto-suave">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="text-sm font-semibold text-alerta">
          {error}
        </p>
      )}
    </div>
  );
}

/** Un desplegable con su etiqueta, con el mismo aspecto que un campo. */
export function CampoSelector({
  id,
  etiqueta,
  opciones,
  className,
  ...props
}: ComponentProps<"select"> & {
  id: string;
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
}) {
  return (
    <div className={unir("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-md font-semibold text-texto">
        {etiqueta}
      </label>
      <select
        id={id}
        className="min-h-11 rounded-control border border-borde-control bg-panel px-3 text-base text-texto transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto"
        {...props}
      >
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </div>
  );
}
