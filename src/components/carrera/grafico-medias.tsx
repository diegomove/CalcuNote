import { useTranslations } from "next-intl";
import Link from "next/link";

import { unir } from "@/components/ui";
import { desnormalizar, formatearNota, type Escala } from "@/domain";

/**
 * La media de cada semestre en columnas, en orden cronológico. El eje Y es
 * la escala más común de las asignaturas (las medias llegan en 0–10 y se
 * pasan a ella). Cada columna lleva su valor encima; al pasar el ratón o
 * tocarla sale el nombre completo, y un clic lleva al semestre. Debajo, para lectores
 * de pantalla, la misma información en una tabla.
 */
export function GraficoMedias({
  semestres,
  escala,
}: {
  semestres: { id?: string; nombre: string; media: number | null }[];
  escala: Escala;
}) {
  const t = useTranslations("Carrera.grafico");
  const fmt = (n: number) => formatearNota(n, escala);
  // Altura en % de la escala: 0 % es el mínimo y 100 %, el máximo.
  const alto = (n: number) =>
    ((n - escala.min) / (escala.max - escala.min)) * 100;
  const marcas = [escala.max, escala.aprobado, escala.min];
  const barra =
    "peer absolute inset-x-0 bottom-0 mx-auto block w-full max-w-12 rounded-t-[4px] bg-evaluado transition-opacity duration-(--duracion-rapida) outline-none hover:opacity-80 focus:opacity-80";

  return (
    <figure>
      <div aria-hidden="true" className="flex gap-2">
        {/* Eje Y: máximo, aprobado y mínimo. */}
        <div className="relative mt-6 h-48 w-8 shrink-0 text-right text-sm text-texto-suave tabular-nums">
          {marcas.map((m) => (
            <span
              key={m}
              className="absolute right-0"
              style={{ bottom: `${alto(m)}%`, transform: "translateY(50%)" }}
            >
              {new Intl.NumberFormat("es-ES").format(m)}
            </span>
          ))}
        </div>

        {/* Encima, sitio para el valor de una columna al máximo. */}
        <div className="min-w-0 flex-1 pt-6">
          <div>
            {/* Zona del gráfico, con las líneas de las marcas. */}
            <div className="relative h-48 border-b border-texto-suave">
              <span
                className="absolute inset-x-0 border-t border-linea"
                style={{ bottom: "100%" }}
              />
              <span
                className="absolute inset-x-0 border-t border-dashed border-borde-control"
                style={{ bottom: `${alto(escala.aprobado)}%` }}
              />
              <ol className="absolute inset-0 flex items-end gap-2 px-1">
                {semestres.map((s, i) => {
                  const valor =
                    s.media === null ? null : desnormalizar(s.media, escala);
                  return (
                    <li
                      key={`${i}-${s.nombre}`}
                      className="relative h-full min-w-0 flex-1"
                    >
                      {/* Columna y valor, medidos sobre la zona del gráfico. */}
                      {valor !== null &&
                        // Solo la barra cuenta: el ratón encima o un toque
                        // (recibe el foco, pero no entra en el recorrido
                        // del tabulador: para los lectores de pantalla y el
                        // teclado está la tabla de debajo) enseñan la
                        // etiqueta, y un clic abre el semestre.
                        (s.id ? (
                          <Link
                            href={`/semestres/${s.id}`}
                            tabIndex={-1}
                            className={barra}
                            style={{ height: `${Math.max(alto(valor), 0.5)}%` }}
                          />
                        ) : (
                          <span
                            tabIndex={-1}
                            className={barra}
                            style={{ height: `${Math.max(alto(valor), 0.5)}%` }}
                          />
                        ))}
                      <span
                        className="absolute inset-x-0 mb-1 text-center text-sm font-semibold tabular-nums"
                        style={{
                          bottom: `${valor === null ? 0 : Math.max(alto(valor), 0)}%`,
                        }}
                      >
                        {valor === null ? "—" : fmt(valor)}
                      </span>
                      {/* Encima de la barra: nombre completo y media. */}
                      {valor !== null && (
                        <span
                          style={{
                            bottom: `calc(${Math.max(alto(valor), 0)}% + 0.25rem)`,
                          }}
                          className={unir(
                            "pointer-events-none absolute z-10 hidden rounded-control bg-texto px-2 py-1 text-sm whitespace-nowrap text-panel peer-hover:block peer-focus:block",
                            // En los extremos, hacia dentro: que no se salga.
                            i === 0
                              ? "left-0"
                              : i === semestres.length - 1
                                ? "right-0"
                                : "left-1/2 -translate-x-1/2",
                          )}
                        >
                          {s.nombre}: {fmt(valor)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
            {/* Eje X: el nombre de cada semestre. */}
            <div className="mt-1.5 flex gap-2 px-1">
              {semestres.map((s, i) => (
                <span
                  key={`${i}-${s.nombre}`}
                  className="line-clamp-2 min-w-0 flex-1 text-center text-xs hyphens-auto text-texto-suave sm:text-sm"
                >
                  {s.nombre}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <table className="sr-only">
        <caption>{t("tabla", { min: escala.min, max: escala.max })}</caption>
        <thead>
          <tr>
            <th scope="col">{t("semestre")}</th>
            <th scope="col">{t("media")}</th>
          </tr>
        </thead>
        <tbody>
          {semestres.map((s, i) => (
            <tr key={`${i}-${s.nombre}`}>
              <th scope="row">
                {s.id ? (
                  <Link href={`/semestres/${s.id}`}>{s.nombre}</Link>
                ) : (
                  s.nombre
                )}
              </th>
              <td>
                {s.media === null
                  ? t("sinNotas")
                  : fmt(desnormalizar(s.media, escala))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
