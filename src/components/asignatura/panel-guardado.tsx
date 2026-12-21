"use client";

import { useState, type ReactNode } from "react";

import { useTranslations } from "next-intl";

import { Boton } from "@/components/ui";
import {
  formatearNota,
  type Asignatura,
  type Conflicto,
  type ValorPanel,
} from "@/domain";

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
  // Lo que llega de otro sitio (issue #10): al panel y a las estadísticas.
  const [externa, setExterna] = useState<Asignatura | null>(null);
  const { guardar, guardarYa, fallo, conflictos, resolver } = useAutoguardado(
    id,
    asignatura,
    (nueva) => {
      setExterna(nueva);
      alActualizar?.(nueva);
    },
  );
  const abrirEditor = useAbrirEditor();

  return (
    <PanelAsignatura
      nombre={nombre}
      codigo={codigo ?? undefined}
      asignatura={asignatura}
      externa={externa}
      alCambiar={(nueva) => {
        guardar(nueva);
        alActualizar?.(nueva);
      }}
      aviso={fallo ? t("errorGuardar") : null}
      debajo={
        conflictos.length > 0 && (
          <Conflictos
            conflictos={conflictos}
            asignatura={asignatura}
            resolver={resolver}
          />
        )
      }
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

/**
 * La misma nota se ha puesto distinta aquí y en otro sitio (issue #10): se
 * pregunta cuál vale. Mientras, se ve la de aquí y vale la de allí.
 */
function Conflictos({
  conflictos,
  asignatura,
  resolver,
}: {
  conflictos: Conflicto[];
  asignatura: Asignatura;
  resolver: (clave: string, queda: "mio" | "suyo") => void;
}) {
  const t = useTranslations("Asignatura.conflicto");
  const nombres = nombresDeValores(asignatura);
  const texto = (v: ValorPanel) =>
    v === null
      ? t("vacia")
      : typeof v === "number"
        ? formatearNota(v, asignatura.escala)
        : (nombres.get(v) ?? v);

  return (
    <div role="alert" className="mx-4.5 mb-4 flex flex-col gap-4">
      {conflictos.map((c) => (
        <div key={c.clave} className="flex flex-col gap-2">
          <p className="text-md">
            {c.clave.startsWith("forma:")
              ? t("textoForma", { suyo: texto(c.suyo), mio: texto(c.mio) })
              : t("texto", {
                  elemento: nombres.get(c.clave) ?? "",
                  suyo: texto(c.suyo),
                  mio: texto(c.mio),
                })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Boton
              variante="secundario"
              onClick={() => resolver(c.clave, "suyo")}
            >
              {t("usar", { valor: texto(c.suyo) })}
            </Boton>
            <Boton
              variante="secundario"
              onClick={() => resolver(c.clave, "mio")}
            >
              {t("mantener", { valor: texto(c.mio) })}
            </Boton>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Nombres de hojas, bonus y formas de evaluar, por id. */
function nombresDeValores(asignatura: Asignatura): Map<string, string> {
  const nombres = new Map<string, string>();
  const formas = (e: Asignatura["evaluacion"]) =>
    e?.opciones.forEach((o) => nombres.set(o.id, o.nombre));
  const recorrer = (cs: Asignatura["componentes"]) =>
    cs.forEach((c) => {
      nombres.set(c.id, c.nombre);
      if (c.bonus) nombres.set(c.bonus.elemento.id, c.bonus.elemento.nombre);
      if ("hijos" in c) {
        formas(c.evaluacion);
        recorrer(c.hijos);
      }
    });
  recorrer(asignatura.componentes);
  if (asignatura.bonus)
    nombres.set(asignatura.bonus.elemento.id, asignatura.bonus.elemento.nombre);
  formas(asignatura.evaluacion);
  return nombres;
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
