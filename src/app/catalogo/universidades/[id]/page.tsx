import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  ListaCatalogo,
  SinVerificar,
  Volver,
} from "@/components/catalogo/lista";
import { obtenerUniversidad } from "@/server/catalogo/consultas";

type Props = PageProps<"/catalogo/universidades/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const universidad = await obtenerUniversidad((await params).id);
  return universidad ? { title: `${universidad.nombre} · CalcuNote` } : {};
}

/** Los grados de una universidad. */
export default async function PaginaUniversidad({ params }: Props) {
  const t = await getTranslations("Catalogo");
  const universidad = await obtenerUniversidad((await params).id);
  if (!universidad) notFound();

  return (
    <>
      <Volver href="/catalogo" texto={t("volver")} />
      <h1 className="mt-2 text-xl font-bold tracking-tight break-words">
        {universidad.nombre}
        {universidad.sinVerificar && <SinVerificar />}
      </h1>
      <h2 className="mt-8 mb-3 text-lg font-bold">{t("grados")}</h2>
      {universidad.grados.length > 0 ? (
        <ListaCatalogo
          entradas={universidad.grados.map((g) => ({
            ...g,
            href: `/catalogo/grados/${g.id}`,
          }))}
        />
      ) : (
        <p className="text-md text-texto-suave">{t("sinGrados")}</p>
      )}
    </>
  );
}
