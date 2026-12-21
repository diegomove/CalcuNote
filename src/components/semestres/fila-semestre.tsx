import Link from "next/link";

import type { SemestreDeLista } from "@/server/semestres/consultas";

import { EditarSemestre } from "./formulario-semestre";

/**
 * Una fila de la lista de semestres. Con el ratón encima (o el foco de teclado dentro),
 * el lápiz entra por la derecha y empuja el curso. En pantallas táctiles,
 * donde no hay «encima», se ve siempre.
 */
export function FilaSemestre({
  semestre,
  carreras,
}: {
  semestre: SemestreDeLista;
  /** Las carreras entre las que moverlo (vacío si solo hay una). */
  carreras: { id: string; nombre: string }[];
}) {
  return (
    <li className="group flex items-center border-b border-linea transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover">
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
      <div
        className={
          "flex w-0 justify-end overflow-hidden opacity-0 transition-[width,opacity] duration-(--duracion-media) ease-salida motion-reduce:transition-none " +
          "group-hover:w-12 group-hover:opacity-100 group-has-focus-visible:w-12 group-has-focus-visible:opacity-100 " +
          "[@media(hover:none)]:w-12 [@media(hover:none)]:opacity-100"
        }
      >
        <EditarSemestre semestre={semestre} carreras={carreras} />
      </div>
    </li>
  );
}
