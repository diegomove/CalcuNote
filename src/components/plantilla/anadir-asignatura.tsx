"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";

import { medir } from "@/analitica/medir";
import { useAbrirEditor } from "@/components/asignatura/editor-asignatura";
import { ListaCatalogo } from "@/components/catalogo/lista";
import { Boton, Campo, PanelHoja } from "@/components/ui";
import { useConsulta } from "@/components/usar-consulta";
import { copiarPlantilla } from "@/server/plantillas/acciones";
import type {
  Plantilla,
  PlantillaHallada,
} from "@/server/plantillas/consultas";

import { EscalaPlantilla, EstructuraPlantilla } from "./estructura";

/**
 * «Añadir asignatura» (issue #19): primero se busca si alguien ya ha
 * publicado cómo se evalúa, y si no, se crea desde cero en el editor.
 */
export function AnadirAsignatura({ semestreId }: { semestreId: string }) {
  const t = useTranslations("AnadirAsignatura");
  const [abierto, setAbierto] = useState(false);
  const abrirEditor = useAbrirEditor();
  const cerrar = () => setAbierto(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex min-h-11 items-center justify-center self-start rounded-control border border-dashed border-borde-control px-4 text-md font-semibold text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto hover:text-texto"
      >
        {t("titulo")}
      </button>
      <PanelHoja abierto={abierto} alCerrar={cerrar} titulo={t("titulo")}>
        <Buscador
          semestreId={semestreId}
          alCerrar={cerrar}
          desdeCero={() => {
            cerrar();
            abrirEditor("nueva");
          }}
        />
      </PanelHoja>
    </>
  );
}

function Buscador({
  semestreId,
  alCerrar,
  desdeCero,
}: {
  semestreId: string;
  alCerrar: () => void;
  desdeCero: () => void;
}) {
  const t = useTranslations("AnadirAsignatura");
  const tp = useTranslations("Plantilla");
  const [texto, setTexto] = useState("");
  // La plantilla que se está viendo, antes de decidir si se añade.
  const [vista, setVista] = useState<string>();
  const [falloAlAnadir, setFalloAlAnadir] = useState(false);
  const [anadiendo, empezar] = useTransition();
  const zona = useRef<HTMLDivElement>(null);

  const q = texto.trim();
  const busqueda = useConsulta<PlantillaHallada[]>(
    q ? `/api/plantillas?${new URLSearchParams({ q })}` : null,
    true,
  );
  const detalle = useConsulta<Plantilla>(
    vista ? `/api/plantillas?${new URLSearchParams({ id: vista })}` : null,
    false,
  );
  const halladas = q ? busqueda.cargado?.datos : undefined;
  // Mientras llega la elegida, no se enseña la que se miró antes.
  const plantilla = detalle.cargando ? undefined : detalle.cargado?.datos;
  const fallo = vista
    ? !detalle.cargando && plantilla === null
    : q !== "" && !busqueda.cargando && halladas === null;

  /** El botón pulsado desaparece: el foco pasa a la lista, no se pierde. */
  function ver(id: string | undefined) {
    setFalloAlAnadir(false);
    setVista(id);
    zona.current?.focus();
  }
  useEffect(() => {
    zona.current?.scrollTo({ top: 0 });
  }, [vista, busqueda.cargado]);

  return (
    <div className="flex h-[min(40rem,calc(100dvh-8rem))] flex-col gap-4">
      {!vista && (
        <Campo
          id="buscar-plantilla"
          type="search"
          etiqueta={t("buscar")}
          ayuda={t("ayuda")}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={200}
          autoComplete="off"
          autoFocus
        />
      )}
      <div
        ref={zona}
        role="region"
        aria-label={t("resultados")}
        aria-busy={vista ? detalle.cargando : busqueda.cargando}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 outline-none"
      >
        {vista && (
          <button
            type="button"
            onClick={() => ver(undefined)}
            className="mb-1 inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
          >
            {t("volver")}
          </button>
        )}
        {fallo && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-md text-alerta">
              {t("error")}
            </p>
            <Boton
              variante="secundario"
              onClick={vista ? detalle.repetir : busqueda.repetir}
            >
              {t("reintentar")}
            </Boton>
          </div>
        )}
        {vista && plantilla && <VistaPrevia plantilla={plantilla} />}
        {!vista && halladas && halladas.length > 0 && (
          <ListaCatalogo
            alElegir={ver}
            entradas={halladas.map((p) => ({
              id: p.id,
              nombre: p.asignatura,
              detalle: (
                <>
                  {[p.codigo, `${p.grado}, ${p.universidad}`]
                    .filter(Boolean)
                    .join(" · ")}
                  <br />
                  {[
                    p.curso,
                    p.alias
                      ? tp("por", { alias: p.alias })
                      : tp("autorEliminado"),
                    p.usos > 0 && t("usos", { n: p.usos }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </>
              ),
            }))}
          />
        )}
        {!vista && halladas?.length === 0 && !busqueda.cargando && (
          <p className="text-md break-words text-texto-suave">
            {t("sinResultados", { texto: q })}
          </p>
        )}
      </div>
      <p role="status" className="sr-only">
        {!vista && halladas && t("encontradas", { n: halladas.length })}
      </p>
      {falloAlAnadir && (
        <p role="alert" className="text-md text-alerta">
          {t("errorAnadir")}
        </p>
      )}
      <div className="flex gap-3 sm:justify-end">
        {vista ? (
          <Boton
            className="min-w-0 flex-1 sm:flex-none"
            disabled={!plantilla || anadiendo}
            onClick={() => {
              setFalloAlAnadir(false);
              empezar(async () => {
                const { ok } = await copiarPlantilla(vista, semestreId).catch(
                  () => ({ ok: false }) as const,
                );
                if (!ok) return setFalloAlAnadir(true);
                medir({ nombre: "plantilla_copiada" });
                medir({
                  nombre: "asignatura_creada",
                  datos: { origen: "plantilla" },
                });
                alCerrar();
              });
            }}
          >
            {anadiendo ? t("anadiendo") : t("anadir")}
          </Boton>
        ) : (
          <Boton className="min-w-0 flex-1 sm:flex-none" onClick={desdeCero}>
            {t("desdeCero")}
          </Boton>
        )}
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cerrar")}
        </Boton>
      </div>
    </div>
  );
}

/** Cómo se evalúa la plantilla elegida, para decidir si se añade. */
function VistaPrevia({ plantilla: p }: { plantilla: Plantilla }) {
  const t = useTranslations("Plantilla");
  return (
    <>
      <h3 className="text-lg font-bold break-words">{p.asignatura}</h3>
      <p className="text-sm text-texto-suave">
        {p.grado.nombre}, {p.universidad}
      </p>
      <p className="mb-4 text-sm text-texto-suave">
        {[
          p.curso,
          p.alias ? t("por", { alias: p.alias }) : t("autorEliminado"),
          t("version", { version: p.version }),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <EstructuraPlantilla asignatura={p.estructura} />
      <div className="mt-4 border-t border-linea pt-3">
        <EscalaPlantilla asignatura={p.estructura} />
      </div>
    </>
  );
}
