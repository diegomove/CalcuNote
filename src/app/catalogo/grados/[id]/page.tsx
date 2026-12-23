import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import {
  ListaCatalogo,
  SinVerificar,
  Volver,
} from "@/components/catalogo/lista";
import { obtenerGrado } from "@/server/catalogo/consultas";

type Props = PageProps<"/catalogo/grados/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const grado = await obtenerGrado((await params).id);
  return grado
    ? {
        title: `${grado.nombre}, ${grado.universidad.nombre} · CalcuNote`,
      }
    : {};
}

/** Las asignaturas de un grado. Las irán creando los usuarios (#17, #18). */
export default async function PaginaGrado({ params }: Props) {
  const t = await getTranslations("Catalogo");
  const grado = await obtenerGrado((await params).id);
  if (!grado) notFound();

  return (
    <>
      <Volver
        href={`/catalogo/universidades/${grado.universidad.id}`}
        texto={grado.universidad.nombre}
      />
      <h1 className="mt-2 text-xl font-bold tracking-tight break-words">
        {grado.nombre}
        {grado.sinVerificar && <SinVerificar />}
      </h1>
      <h2 className="mt-8 mb-3 text-lg font-bold">{t("asignaturas")}</h2>
      {grado.asignaturas.length > 0 ? (
        <ListaCatalogo entradas={grado.asignaturas} />
      ) : (
        <p className="text-md text-texto-suave">{t("sinAsignaturas")}</p>
      )}
    </>
  );
}
