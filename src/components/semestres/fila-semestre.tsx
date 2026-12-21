import Link from "next/link";
import type { Ref } from "react";

import { unir, type PropsOrdenable } from "@/components/ui";

import type { SemestreDeLista } from "@/server/semestres/consultas";

import { EditarSemestre } from "./formulario-semestre";

/**
 * Aparece con el ratón encima o el foco dentro; en táctil, siempre. Clases
 * escritas enteras: Tailwind no ve las que se montan con variables.
 */
const aparece =
  "flex w-0 overflow-hidden opacity-0 transition-[width,opacity] duration-(--duracion-media) ease-salida motion-reduce:transition-none group-hover:opacity-100 group-has-focus-visible:opacity-100 [@media(hover:none)]:opacity-100";
const ancho11 =
  "group-hover:w-11 group-has-focus-visible:w-11 [@media(hover:none)]:w-11";
const ancho12 =
  "group-hover:w-12 group-has-focus-visible:w-12 [@media(hover:none)]:w-12";

/**
 * Una fila de la lista de semestres. Con el ratón encima (o el foco de teclado dentro),
 * el lápiz entra por la derecha y empuja el curso, y el asa para moverla
 * entra por la izquierda. En pantallas táctiles, donde no hay «encima», se
 * ven siempre.
 */
export function FilaSemestre({
  semestre,
  carreras,
  ordenable,
}: {
  semestre: SemestreDeLista;
  /** Las carreras entre las que moverlo (vacío si solo hay una). */
  carreras: { id: string; nombre: string }[];
  ordenable?: PropsOrdenable;
}) {
  const asa = ordenable?.asa;
  return (
    <li
      ref={ordenable?.ref as Ref<HTMLLIElement> | undefined}
      style={ordenable?.style}
      className={unir(
        "group flex items-center border-b border-linea bg-fondo transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover",
        ordenable?.arrastrando && "bg-panel shadow-md",
      )}
    >
      {asa && (
        <div className={unir(aparece, ancho11, "justify-start")}>{asa}</div>
      )}
      <Link
        href={`/semestres/${semestre.id}`}
        className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-4 px-1 py-3"
      >
        <span className="truncate text-base font-semibold">
          {semestre.nombre}
        </span>
        {semestre.cursoAcademico && (
          <span className="shrink-0 text-sm text-texto-suave tabular-nums">
            {semestre.cursoAcademico}
          </span>
        )}
      </Link>
      <div className={unir(aparece, ancho12, "justify-end")}>
        <EditarSemestre semestre={semestre} carreras={carreras} />
      </div>
    </li>
  );
}
