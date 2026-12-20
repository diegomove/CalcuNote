import type { ComponentProps } from "react";

import { unir } from "./unir";

/** Contenedor con borde fino y sin sombra, como pide la dirección Cobalto. */
export function Tarjeta({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={unir(
        "rounded-tarjeta border border-borde bg-superficie p-5 sm:p-6",
        className,
      )}
      {...props}
    />
  );
}
