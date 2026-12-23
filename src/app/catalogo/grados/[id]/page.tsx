import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { ListaCatalogo, Volver } from "@/components/catalogo/lista";
import { obtenerGrado } from "@/server/catalogo/consultas";

type Props = PageProps<"/catalogo/grados/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const grado = await obtenerGrado((await params).id);
  return grado
    ? {
        title: `${grado.nombre}, ${grado.universidades.nombre} · CalcuNote`,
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
        href={`/catalogo/universidades/${grado.universidades.id}`}
        texto={grado.universidades.nombre}
      />
      <h1 className="mt-2 text-xl font-bold tracking-tight break-words">
        {grado.nombre}
      </h1>
      <h2 className="mt-8 mb-3 text-lg font-bold">{t("asignaturas")}</h2>
      {grado.asignaturas_catalogo.length > 0 ? (
        <ListaCatalogo
          entradas={grado.asignaturas_catalogo.map((a) => ({
            id: a.id,
            nombre: a.nombre,
            detalle: a.codigo ?? undefined,
          }))}
        />
      ) : (
        <p className="text-md text-texto-suave">{t("sinAsignaturas")}</p>
      )}
    </>
  );
}
