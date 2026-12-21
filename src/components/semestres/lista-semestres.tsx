"use client";

import { Ordenable } from "@/components/ui";
import { moverSemestre } from "@/server/semestres/acciones";
import type { SemestreDeLista } from "@/server/semestres/consultas";

import { FilaSemestre } from "./fila-semestre";

/** Los semestres de una carrera, en su orden; se reordenan con el asa. */
export function ListaSemestres({
  semestres,
  carreras,
  etiqueta,
}: {
  semestres: SemestreDeLista[];
  carreras: { id: string; nombre: string }[];
  etiqueta: string;
}) {
  return (
    <ul className="border-t border-linea" aria-label={etiqueta}>
      <Ordenable
        elementos={semestres}
        nombre={(s) => s.nombre}
        alMover={moverSemestre}
      >
        {(s, ordenable) => (
          <FilaSemestre
            key={s.id}
            semestre={s}
            carreras={carreras}
            ordenable={ordenable}
          />
        )}
      </Ordenable>
    </ul>
  );
}
