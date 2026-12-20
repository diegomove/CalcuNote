import { Nota } from "./nota";
import { unir } from "./unir";

export type SegmentoBarra = {
  id: string;
  etiqueta: string;
  /** Puntos que aporta a la nota final, en la escala de la asignatura. */
  valor: number;
  /** Texto ya formateado para la leyenda, por ejemplo "1,68". */
  textoValor: string;
};

const tonos = ["bg-barra-1", "bg-barra-2", "bg-barra-3"];

// Lo que falta por evaluar se dibuja rayado, no con otro color plano.
const rayado =
  "repeating-linear-gradient(135deg, var(--pendiente) 0 6px, transparent 6px 12px)";

type PropsBarra = {
  segmentos: SegmentoBarra[];
  minimo: number;
  maximo: number;
  /** Dónde va la marca del aprobado. */
  aprobado: number;
  etiquetaPendiente: string;
  /** Resumen para lectores de pantalla, ya que la barra es un dibujo. */
  descripcion: string;
  className?: string;
};

/**
 * Cuánto aporta cada bloque a la nota. Los segmentos se apilan de izquierda a
 * derecha y la línea vertical marca el aprobado.
 */
export function BarraApilada({
  segmentos,
  minimo,
  maximo,
  aprobado,
  etiquetaPendiente,
  descripcion,
  className,
}: PropsBarra) {
  const rango = maximo - minimo;
  const porcentaje = (valor: number) =>
    `${Math.min(Math.max((valor / rango) * 100, 0), 100)}%`;

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={descripcion}
        className="relative my-2 flex h-3.5 rounded-barra"
        style={{ backgroundImage: rayado }}
      >
        <div className="flex w-full overflow-hidden rounded-barra">
          {segmentos.map((s, i) => (
            <span
              key={s.id}
              className={unir("h-full", tonos[i % tonos.length])}
              style={{ width: porcentaje(s.valor) }}
            />
          ))}
        </div>
        <span
          className="absolute -top-1 -bottom-1 w-0.5 bg-texto"
          style={{ left: porcentaje(aprobado - minimo) }}
        />
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-texto-suave">
        {segmentos.map((s, i) => (
          <li key={s.id} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={unir(
                "size-2.5 rounded-[3px]",
                tonos[i % tonos.length],
              )}
            />
            {s.etiqueta}
            <Nota className="text-texto">{s.textoValor}</Nota>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-[3px] border border-borde-control"
            style={{ backgroundImage: rayado }}
          />
          {etiquetaPendiente}
        </li>
      </ul>
    </div>
  );
}
