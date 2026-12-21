import type { ComponentProps } from "react";

import { unir } from "./unir";

const variantes = {
  primario: "bg-accion text-sobre-accion hover:bg-accion-activa",
  secundario: "border border-borde-control text-texto hover:bg-hover",
  /** Para lo que no se puede deshacer, como eliminar. */
  peligro: "bg-alerta text-sobre-accion hover:bg-alerta/90",
  /** Para añadir algo nuevo: borde punteado, como un hueco por rellenar. */
  anadir:
    "border border-dashed border-borde-control text-texto-suave hover:border-texto hover:text-texto",
} as const;

type PropsBoton = ComponentProps<"button"> & {
  variante?: keyof typeof variantes;
};

/** Botón de 44 px de alto como mínimo, el tamaño táctil que pide WCAG 2.2. */
export function Boton({
  variante = "primario",
  type = "button",
  className,
  ...props
}: PropsBoton) {
  return (
    <button
      type={type}
      className={unir(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-md font-semibold",
        "transition-colors duration-(--duracion-rapida) ease-salida",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variantes[variante],
        className,
      )}
      {...props}
    />
  );
}
