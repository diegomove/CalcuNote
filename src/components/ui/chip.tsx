import type { ComponentProps, ReactNode } from "react";

import { IconoAprobado, IconoRiesgo, IconoSuspenso } from "./iconos";
import { unir } from "./unir";

const variantes = {
  neutro: "bg-superficie-suave text-texto-suave",
  peso: "bg-aviso-fondo text-aviso-texto font-mono",
  /** Hueco pendiente: borde punteado con la nota necesaria dentro. */
  hueco: "border-[1.5px] border-dashed border-accion text-accion font-mono",
} as const;

type PropsChip = ComponentProps<"span"> & {
  variante?: keyof typeof variantes;
};

export function Chip({ variante = "neutro", className, ...props }: PropsChip) {
  return (
    <span
      className={unir(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-semibold",
        variante === "hueco" && "rounded-control",
        variantes[variante],
        className,
      )}
      {...props}
    />
  );
}

export type EstadoVisual = "aprobado" | "riesgo" | "suspenso";

const estados: Record<EstadoVisual, { clases: string; icono: ReactNode }> = {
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
};

/** Estado de una asignatura: siempre color, icono y texto a la vez. */
export function ChipEstado({
  estado,
  children,
  className,
}: {
  estado: EstadoVisual;
  children: ReactNode;
  className?: string;
}) {
  const { clases, icono } = estados[estado];
  return (
    <span
      className={unir(
        "inline-flex items-center gap-1.5 rounded-full py-1 pr-3 pl-2 text-sm font-semibold",
        clases,
        className,
      )}
    >
      {icono}
      {children}
    </span>
  );
}
