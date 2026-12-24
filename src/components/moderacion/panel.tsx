"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";

import { Acciones, Boton, PanelHoja } from "@/components/ui";
import {
  cuentaLimpiada,
  descartarReportes,
  moderarPlantilla,
  rechazarEntrada,
  verificarEntrada,
  type ResultadoModerar,
} from "@/server/moderacion/acciones";
import type {
  EntradaSinVerificar,
  PlantillaParaModerar,
} from "@/server/moderacion/consultas";

const boton =
  "inline-flex min-h-11 items-center text-md font-semibold text-enlace underline-offset-4 hover:underline disabled:opacity-50";

/** Una acción del panel: si va bien, la fila cambia o desaparece sola. */
function useModerar() {
  const [error, setError] = useState<"guardar" | "enUso">();
  const [ocupado, empezar] = useTransition();
  const moderar = (accion: () => Promise<ResultadoModerar>) => {
    setError(undefined);
    empezar(async () => {
      const r = await accion().catch((e): ResultadoModerar => {
        // Volver al panel llega como un error: ese lo maneja Next.
        unstable_rethrow(e);
        return { ok: false, error: "guardar" };
      });
      if (!r.ok) setError(r.error);
    });
  };
  return { error, ocupado, moderar };
}

function Fallo({ error }: { error?: "guardar" | "enUso" }) {
  const t = useTranslations("Moderacion");
  return (
    error && (
      <p role="alert" className="text-md text-alerta">
        {t(`errores.${error}`)}
      </p>
    )
  );
}

function Motivos({ reportes }: Pick<PlantillaParaModerar, "reportes">) {
  const t = useTranslations("Reportar");
  return (
    <ul className="mt-2 flex flex-col gap-1 text-md">
      {reportes.map((r) => (
        <li key={r.id} className="break-words">
          <span className="font-semibold">{t(`motivos.${r.motivo}`)}</span>
          {r.detalle && `: ${r.detalle}`}
        </li>
      ))}
    </ul>
  );
}

/**
 * Los reportes pendientes, en la página de la plantilla y solo para un
 * moderador: se decide viendo lo reportado, y se vuelve al panel.
 */
export function RevisarReportes({
  plantillaId,
  reportes,
}: { plantillaId: string } & Pick<PlantillaParaModerar, "reportes">) {
  const t = useTranslations("Moderacion");
  const { error, ocupado, moderar } = useModerar();
  return (
    <section
      aria-label={t("reportes")}
      className="mt-6 rounded-panel border border-alerta bg-panel px-4.5 py-4"
    >
      <h2 className="text-lg font-bold">{t("reportes")}</h2>
      <Motivos reportes={reportes} />
      <Fallo error={error} />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {/* Sin confirmar: se deshace en el panel. */}
        <Boton
          disabled={ocupado}
          onClick={() =>
            moderar(() => moderarPlantilla(plantillaId, true, true))
          }
        >
          {t("retirarPlantilla")}
        </Boton>
        <Boton
          variante="secundario"
          disabled={ocupado}
          onClick={() =>
            moderar(() =>
              descartarReportes(
                reportes.map((r) => r.id),
                true,
              ),
            )
          }
        >
          {t("descartar")}
        </Boton>
      </div>
    </section>
  );
}

/** Una plantilla con reportes pendientes, o ya retirada. */
export function FilaPlantilla({
  plantilla: p,
}: {
  plantilla: PlantillaParaModerar;
}) {
  const t = useTranslations("Moderacion");
  const tp = useTranslations("Plantilla");
  const { error, ocupado, moderar } = useModerar();
  const de = { nombre: p.asignatura };
  return (
    <li className="border-b border-linea py-3">
      <p className="text-base font-semibold break-words">
        {p.moderada ? (
          p.asignatura
        ) : (
          <Link
            href={`/plantillas/${p.id}`}
            className="underline-offset-4 hover:underline"
          >
            {p.asignatura}
          </Link>
        )}
      </p>
      <p className="text-sm break-words text-texto-suave">
        {p.grado}, {p.universidad}
        <br />
        {[
          p.curso,
          p.alias ? tp("por", { alias: p.alias }) : tp("autorEliminado"),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {p.reportes.length > 0 && <Motivos reportes={p.reportes} />}
      <div className="flex flex-wrap gap-x-5">
        {/* Sin confirmar: se deshace en el mismo sitio. */}
        <button
          type="button"
          disabled={ocupado}
          onClick={() => moderar(() => moderarPlantilla(p.id, !p.moderada))}
          aria-label={t(p.moderada ? "publicarDe" : "retirarDe", de)}
          className={boton}
        >
          {t(p.moderada ? "publicar" : "retirar")}
        </button>
        {!p.moderada && (
          <button
            type="button"
            disabled={ocupado}
            onClick={() =>
              moderar(() => descartarReportes(p.reportes.map((r) => r.id)))
            }
            aria-label={t("descartarDe", de)}
            className={boton}
          >
            {t("descartar")}
          </button>
        )}
      </div>
      <Fallo error={error} />
    </li>
  );
}

/** Una entrada del catálogo sin verificar. */
export function FilaEntrada({ entrada: e }: { entrada: EntradaSinVerificar }) {
  const t = useTranslations("Moderacion");
  const { error, ocupado, moderar } = useModerar();
  const [rechazando, setRechazando] = useState(false);
  const de = { nombre: e.nombre };
  return (
    <li className="border-b border-linea py-3">
      <p className="text-base font-semibold break-words">
        <Link
          href={e.href}
          prefetch={false}
          className="underline-offset-4 hover:underline"
        >
          {e.nombre}
        </Link>
      </p>
      {e.detalle && (
        <p className="text-sm break-words text-texto-suave">{e.detalle}</p>
      )}
      <div className="flex flex-wrap gap-x-5">
        <button
          type="button"
          disabled={ocupado}
          onClick={() => moderar(() => verificarEntrada(e.tipo, e.id))}
          aria-label={t("verificarDe", de)}
          className={boton}
        >
          {t("verificar")}
        </button>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => setRechazando(true)}
          aria-label={t("rechazarDe", de)}
          className={boton}
        >
          {t("rechazar")}
        </button>
      </div>
      <Fallo error={error} />
      {/* Esto sí se confirma: borra la entrada. */}
      <PanelHoja
        abierto={rechazando}
        alCerrar={() => setRechazando(false)}
        titulo={t("rechazarDe", de)}
      >
        <p className="text-md">{t(`rechazarAviso.${e.tipo}`)}</p>
        <Acciones>
          <Boton variante="secundario" onClick={() => setRechazando(false)}>
            {t("cancelar")}
          </Boton>
          <Boton
            variante="peligro"
            onClick={() => {
              setRechazando(false);
              moderar(() => rechazarEntrada(e.tipo, e.id));
            }}
          >
            {t("rechazar")}
          </Boton>
        </Acciones>
      </PanelHoja>
    </li>
  );
}

/** Una cuenta borrada: su identificador, para quitarla de PostHog. */
export function FilaCuentaBorrada({ id }: { id: string }) {
  const t = useTranslations("Moderacion");
  const { error, ocupado, moderar } = useModerar();
  return (
    <li className="border-b border-linea py-3">
      <p className="font-mono text-sm break-all select-all">{id}</p>
      <button
        type="button"
        disabled={ocupado}
        onClick={() => moderar(() => cuentaLimpiada(id))}
        aria-label={t("borradas.hechoDe", { id })}
        className={boton}
      >
        {t("borradas.hecho")}
      </button>
      <Fallo error={error} />
    </li>
  );
}
