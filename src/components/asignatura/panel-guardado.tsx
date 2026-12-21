"use client";

import type { ReactNode } from "react";

import { useTranslations } from "next-intl";

import type { Asignatura } from "@/domain";

import { useAbrirEditor } from "./editor-asignatura";
import { PanelAsignatura } from "./panel-asignatura";
import { useAutoguardado } from "./usar-autoguardado";

/**
 * Panel de una asignatura guardada: las notas se guardan solas al escribirlas
 * y, al desplegarlo, ofrece editar su evaluación. No se muestra "guardado":
 * solo se avisa si algo falla.
 */
export function PanelGuardado({
  id,
  nombre,
  codigo,
  asignatura,
  alActualizar,
  asa,
}: {
  asa?: ReactNode;
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
  /** Cada cambio de nota, al momento (p. ej. para las estadísticas). */
  alActualizar?: (asignatura: Asignatura) => void;
}) {
  const t = useTranslations("Asignatura");
  const { guardar, guardarYa, fallo } = useAutoguardado(id);
  const abrirEditor = useAbrirEditor();

  return (
    <PanelAsignatura
      nombre={nombre}
      codigo={codigo ?? undefined}
      asignatura={asignatura}
      alCambiar={(nueva) => {
        guardar(nueva);
        alActualizar?.(nueva);
      }}
      aviso={fallo ? t("errorGuardar") : null}
      asa={asa}
      pie={
        <button
          type="button"
          onClick={() => {
            // Lo pendiente se guarda ya: el editor parte de lo guardado.
            void guardarYa();
            abrirEditor(id);
          }}
          aria-label={t("editarEvaluacion")}
          title={t("editarEvaluacion")}
          className="-mr-2.5 flex size-11 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-texto"
        >
          {/* Lápiz */}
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
      }
    />
  );
}

export function BotonAnadirAsignatura() {
  const t = useTranslations("Semestre");
  const abrirEditor = useAbrirEditor();
  return (
    <button
      type="button"
      onClick={() => abrirEditor("nueva")}
      className="inline-flex min-h-11 items-center justify-center self-start rounded-control border border-dashed border-borde-control px-4 text-md font-semibold text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto hover:text-texto"
    >
      {t("anadir")}
    </button>
  );
}
