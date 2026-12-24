import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Volver } from "@/components/catalogo/lista";
import {
  FilaCuentaBorrada,
  FilaEntrada,
  FilaPlantilla,
} from "@/components/moderacion/panel";
import {
  cuentasPorLimpiar,
  entradasSinVerificar,
  esModerador,
  plantillasParaModerar,
} from "@/server/moderacion/consultas";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Moderacion");
  return { title: t("titulo"), robots: { index: false } };
}

/** El panel de moderación (issue #21). Para los demás, no existe. */
export default async function PaginaModeracion() {
  if (!(await esModerador())) notFound();
  const t = await getTranslations("Moderacion");
  const [plantillas, entradas, borradas] = await Promise.all([
    plantillasParaModerar(),
    entradasSinVerificar(),
    cuentasPorLimpiar(),
  ]);
  const reportadas = plantillas.filter((p) => !p.moderada);
  const retiradas = plantillas.filter((p) => p.moderada);
  const grupos = (["universidad", "grado", "asignatura"] as const)
    .map((tipo) => ({ tipo, lista: entradas.filter((e) => e.tipo === tipo) }))
    .filter(({ lista }) => lista.length > 0);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-16 sm:px-8 sm:pt-10">
      <Volver href="/" texto={t("volver")} />
      <h1 className="mt-2 text-xl font-bold tracking-tight">{t("titulo")}</h1>
      {plantillas.length + entradas.length + borradas.length === 0 && (
        <p className="mt-2 text-md text-texto-suave">{t("nada")}</p>
      )}
      {reportadas.length > 0 && (
        <Seccion titulo={t("reportadas")}>
          {reportadas.map((p) => (
            <FilaPlantilla key={p.id} plantilla={p} />
          ))}
        </Seccion>
      )}
      {grupos.map(({ tipo, lista }) => (
        <Seccion key={tipo} titulo={t(`sinVerificar.${tipo}`)}>
          {lista.map((e) => (
            <FilaEntrada key={e.id} entrada={e} />
          ))}
        </Seccion>
      ))}
      {borradas.length > 0 && (
        <Seccion titulo={t("borradas.titulo")} ayuda={t("borradas.que")}>
          {borradas.map((id) => (
            <FilaCuentaBorrada key={id} id={id} />
          ))}
        </Seccion>
      )}
      {retiradas.length > 0 && (
        <Seccion titulo={t("retiradas")}>
          {retiradas.map((p) => (
            <FilaPlantilla key={p.id} plantilla={p} />
          ))}
        </Seccion>
      )}
    </main>
  );
}

function Seccion({
  titulo,
  ayuda,
  children,
}: {
  titulo: string;
  ayuda?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={titulo} className="mt-8">
      <h2 className="mb-3 text-lg font-bold">{titulo}</h2>
      {ayuda && <p className="mb-3 text-md text-texto-suave">{ayuda}</p>}
      <ul className="border-t border-linea">{children}</ul>
    </section>
  );
}
