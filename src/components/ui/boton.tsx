import Link from "next/link";
import type { ComponentProps } from "react";

import { unir } from "./unir";

const variantes = {
  primario: "bg-accion text-sobre-accion hover:bg-accion-activa",
  secundario: "border border-borde-control text-texto hover:bg-hover",
  /** Para compartir con los demás: el azul de CalcuNote. */
  publicar: "bg-enlace text-sobre-accion hover:bg-enlace/90",
  /** Para lo que no se puede deshacer, como eliminar. */
  peligro: "bg-alerta text-sobre-accion hover:bg-alerta/90",
  /** Para añadir algo nuevo: borde punteado, como un hueco por rellenar. */
  anadir:
    "border border-dashed border-borde-control text-texto-suave hover:border-texto hover:text-texto",
} as const;

type PropsBoton = ComponentProps<"button"> & {
  variante?: keyof typeof variantes;
};

const base = unir(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-md font-semibold",
  "transition-colors duration-(--duracion-rapida) ease-salida",
);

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
        base,
        "disabled:cursor-not-allowed disabled:opacity-50",
        variantes[variante],
        className,
      )}
      {...props}
    />
  );
}

/** Un enlace con aspecto de botón: lleva a otra página. */
export function EnlaceBoton({
  variante = "secundario",
  className,
  ...props
}: ComponentProps<typeof Link> & { variante?: keyof typeof variantes }) {
  return (
    <Link className={unir(base, variantes[variante], className)} {...props} />
  );
}
