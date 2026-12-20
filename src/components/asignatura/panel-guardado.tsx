"use client";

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
}: {
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
}) {
  const t = useTranslations("Asignatura");
  const { guardar, fallo } = useAutoguardado(id);
  const abrirEditor = useAbrirEditor();

  return (
    <PanelAsignatura
      nombre={nombre}
      codigo={codigo ?? undefined}
      asignatura={asignatura}
      alCambiar={guardar}
      aviso={fallo ? t("errorGuardar") : null}
      pie={
        <button
          type="button"
          onClick={() => abrirEditor(id)}
          className="min-h-11 text-md font-semibold text-enlace underline-offset-4 hover:underline"
        >
          {t("editarEvaluacion")}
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
