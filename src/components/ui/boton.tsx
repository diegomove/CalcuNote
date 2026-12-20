import type { ComponentProps } from "react";

import { unir } from "./unir";

const variantes = {
  primario:
    "bg-accion text-texto-sobre-accion hover:bg-accion-activa active:bg-accion-activa",
  secundario:
    "border border-borde-control bg-superficie text-texto hover:bg-superficie-suave",
  fantasma: "text-accion hover:bg-aviso-fondo",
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
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-base font-semibold transition-colors",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variantes[variante],
        className,
      )}
      {...props}
    />
  );
}
