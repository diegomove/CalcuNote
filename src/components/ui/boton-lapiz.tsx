import { unir } from "./unir";

/** Botón de 44 px con un lápiz: abre la edición de algo (lleva su nombre). */
export function BotonLapiz({
  etiqueta,
  onClick,
  className,
}: {
  etiqueta: string;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      className={unir(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-texto",
        className,
      )}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4.5">
        <path
          d="M10.5 2.5l3 3L5.5 13.5 2 14l.5-3.5 8-8zM9 4l3 3"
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
