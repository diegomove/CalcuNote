import type { ComponentProps } from "react";

/*
 * Iconos de estado dibujados a mano (trazo de 2 px, 20 × 20).
 * Son decorativos: el estado siempre va también en texto, así que se ocultan
 * a los lectores de pantalla.
 */
function Icono({ children, ...props }: ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 20 20"
      width="1.25em"
      height="1.25em"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

export function IconoAprobado(props: ComponentProps<"svg">) {
  return (
    <Icono {...props}>
      <circle cx="10" cy="10" r="8" />
      <path d="m6.5 10.2 2.3 2.3 4.7-5" />
    </Icono>
  );
}

export function IconoRiesgo(props: ComponentProps<"svg">) {
  return (
    <Icono {...props}>
      <path d="M10 2.8 18 16.5H2z" />
      <path d="M10 8v3.6M10 14.1v.1" />
    </Icono>
  );
}

export function IconoSuspenso(props: ComponentProps<"svg">) {
  return (
    <Icono {...props}>
      <circle cx="10" cy="10" r="8" />
      <path d="m7.2 7.2 5.6 5.6M12.8 7.2l-5.6 5.6" />
    </Icono>
  );
}

export function IconoInfo(props: ComponentProps<"svg">) {
  return (
    <Icono {...props}>
      <circle cx="10" cy="10" r="8" />
      <path d="M10 9v5M10 6.2v.1" />
    </Icono>
  );
}
