"use client";

import { useTranslations } from "next-intl";
import { useState, type Ref } from "react";

import { firma } from "@/components/asignatura/firma";
import { PanelGuardado } from "@/components/asignatura/panel-guardado";
import { AnadirAsignatura } from "@/components/plantilla/anadir-asignatura";
import { Ordenable, unir } from "@/components/ui";
import { moverAsignatura } from "@/server/asignaturas/acciones";
import {
  escalasPredefinidas,
  estadisticasSemestre,
  formatearNota,
  type Asignatura,
} from "@/domain";

type Fila = {
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
};

/**
 * Las asignaturas de un semestre y, debajo, sus estadísticas. Las notas se
 * escriben en cada panel y se guardan solas sin recargar la página: por eso
 * las estadísticas se calculan aquí, con la versión de cada panel.
 */
export function AsignaturasSemestre({
  semestreId,
  asignaturas,
}: {
  semestreId: string;
  asignaturas: Fila[];
}) {
  // La versión de cada panel, con la firma de la estructura de la que salió:
  // si el editor cambia la estructura, manda la nueva (del servidor).
  const [delPanel, setDelPanel] = useState<
    Record<string, { firma: string; asignatura: Asignatura }>
  >({});
  const actuales = asignaturas.map((a) => {
    const f = firma(a.asignatura);
    const delSuyo = delPanel[a.id];
    return delSuyo?.firma === f ? delSuyo.asignatura : a.asignatura;
  });

  return (
    <>
      <div className="mt-6 grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] items-start gap-x-5 gap-y-6">
        <Ordenable
          elementos={asignaturas}
          nombre={(a) => a.nombre}
          alMover={(id, despuesDe) =>
            moverAsignatura(semestreId, id, despuesDe)
          }
          rejilla
        >
          {(a, { ref, style, asa, arrastrando }) => {
            const f = firma(a.asignatura);
            return (
              <div
                key={a.id}
                ref={ref as Ref<HTMLDivElement>}
                style={style}
                className={unir("rounded-panel", arrastrando && "shadow-lg")}
              >
                <PanelGuardado
                  // Con otra estructura (cambiada en el editor), el panel
                  // empieza de cero.
                  key={f}
                  id={a.id}
                  nombre={a.nombre}
                  codigo={a.codigo}
                  asignatura={a.asignatura}
                  asa={asa}
                  alActualizar={(asignatura) =>
                    setDelPanel((d) => ({
                      ...d,
                      [a.id]: { firma: f, asignatura },
                    }))
                  }
                />
              </div>
            );
          }}
        </Ordenable>
        <AnadirAsignatura semestreId={semestreId} />
      </div>
      {asignaturas.length > 0 && <Estadisticas asignaturas={actuales} />}
    </>
  );
}

/** Media, aprobadas, ECTS y notas pendientes del semestre (issue #11). */
function Estadisticas({ asignaturas }: { asignaturas: Asignatura[] }) {
  const t = useTranslations("Semestre.estadisticas");
  const e = estadisticasSemestre(asignaturas);
  // Las medias van siempre en 0–10 (ADR-0008).
  const fmt = (n: number | null) =>
    n === null ? "—" : formatearNota(n, escalasPredefinidas.espana);
  const numero = (n: number) => new Intl.NumberFormat("es-ES").format(n);
  const simple = fmt(e.mediaSimple);
  const ponderada = e.mediaPonderada === null ? null : fmt(e.mediaPonderada);

  const datos: [string, string][] = [
    ...(ponderada === null || ponderada === simple
      ? [[t("media"), simple] as [string, string]]
      : [
          [t("mediaPonderada"), ponderada] as [string, string],
          [t("mediaSimple"), simple] as [string, string],
        ]),
    [t("aprobadas"), `${e.aprobadas}/${e.asignaturas}`],
    ...(e.ectsTotales > 0
      ? [
          [
            t("ects"),
            t("deTotal", {
              valor: numero(e.ectsConseguidos),
              total: numero(e.ectsTotales),
            }),
          ] as [string, string],
        ]
      : []),
    [t("pendientes"), numero(e.notasPendientes)],
  ];

  return (
    <section
      aria-labelledby="estadisticas-titulo"
      className="mt-8 rounded-panel border border-linea bg-panel px-4.5 py-4"
    >
      <h2 id="estadisticas-titulo" className="text-md font-bold">
        {t("titulo")}
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
        {datos.map(([etiqueta, valor]) => (
          <div key={etiqueta} className="flex flex-col gap-0.5">
            <dt className="text-sm text-texto-suave">{etiqueta}</dt>
            <dd className="text-lg font-semibold">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
