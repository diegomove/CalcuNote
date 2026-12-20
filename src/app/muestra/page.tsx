import type { Metadata } from "next";
import { useTranslations } from "next-intl";

import { PanelAsignatura } from "@/components/asignatura/panel-asignatura";
import { Boton, Campo } from "@/components/ui";

import { asignaturasDeMuestra } from "./datos";

export const metadata: Metadata = {
  title: "Muestra · CalcuNote",
  robots: { index: false },
};

/** Página de muestra del design system (ADR-0015), con el motor de cálculo real. */
export default function Muestra() {
  const t = useTranslations("Muestra");

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pt-10 pb-16 sm:px-8">
      <h1 className="mb-6 text-xl font-bold tracking-tight">{t("titulo")}</h1>

      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,21rem),1fr))] items-start gap-x-5 gap-y-6">
        {asignaturasDeMuestra.map((a) => (
          <PanelAsignatura
            key={a.id}
            nombre={a.nombre}
            codigo={a.codigo}
            asignatura={a.asignatura}
            abiertaAlEmpezar={a.abierta}
          />
        ))}
        <Boton variante="anadir" className="justify-self-start">
          {t("anadir")}
        </Boton>
      </div>
      <p className="mt-6 text-sm text-texto-suave">{t("ejemplo")}</p>

      <section className="mt-16 border-t border-linea pt-8">
        <h2 className="mb-6 text-lg font-bold">{t("controles")}</h2>
        <div className="flex flex-wrap gap-3">
          <Boton>{t("botonPrimario")}</Boton>
          <Boton variante="secundario">{t("botonSecundario")}</Boton>
          <Boton disabled>{t("botonDesactivado")}</Boton>
        </div>
        <div className="mt-8 grid max-w-2xl gap-6 sm:grid-cols-2">
          <Campo
            id="muestra-nombre"
            etiqueta={t("campoNombre")}
            ayuda={t("campoNombreAyuda")}
            defaultValue="Cálculo I"
          />
          <Campo
            id="muestra-creditos"
            etiqueta={t("campoCreditos")}
            error={t("campoCreditosError")}
            defaultValue="0"
            numerico
          />
        </div>
      </section>
    </main>
  );
}
