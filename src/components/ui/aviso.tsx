import type { ComponentProps, ReactNode } from "react";

import { IconoAprobado, IconoInfo, IconoRiesgo, IconoSuspenso } from "./iconos";
import { unir } from "./unir";

const tonos = {
  info: { clases: "bg-aviso-fondo text-aviso-texto", icono: <IconoInfo /> },
  aprobado: {
    clases: "bg-aprobado-fondo text-aprobado-texto",
    icono: <IconoAprobado />,
  },
  riesgo: {
    clases: "bg-riesgo-fondo text-riesgo-texto",
    icono: <IconoRiesgo />,
  },
  suspenso: {
    clases: "bg-suspenso-fondo text-suspenso-texto",
    icono: <IconoSuspenso />,
  },
} satisfies Record<string, { clases: string; icono: ReactNode }>;

type PropsAviso = ComponentProps<"div"> & { tono?: keyof typeof tonos };

/** Mensaje de ayuda destacado (el "callout" del boceto). */
export function Aviso({
  tono = "info",
  className,
  children,
  ...props
}: PropsAviso) {
  const { clases, icono } = tonos[tono];
  return (
    <div
      className={unir(
        "flex gap-3 rounded-aviso px-4 py-3.5 text-base",
        clases,
        className,
      )}
      {...props}
    >
      <span className="mt-0.5 shrink-0">{icono}</span>
      <div>{children}</div>
    </div>
  );
}
