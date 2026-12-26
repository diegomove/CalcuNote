import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ListaCatalogo, Volver } from "@/components/catalogo/lista";
import { AbrirCatalogo } from "@/components/catalogo/ventana";
import { listarUniversidades } from "@/server/catalogo/consultas";
import { aliasParaCabecera } from "@/server/cuenta/consultas";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Catalogo");
  return { title: `${t("titulo")} · CalcuNote`, description: t("descripcion") };
}

/**
 * La página pública del catálogo (issue #16): todas las universidades. Se
 * busca en la ventana, que también se podrá abrir desde otras páginas.
 */
export default async function PaginaCatalogo() {
  const t = await getTranslations("Catalogo");
  const [universidades, { conCuenta }] = await Promise.all([
    listarUniversidades(),
    aliasParaCabecera(),
  ]);

  return (
    <>
      <Volver href="/" texto={t("aSemestres")} />
      <h1 className="mt-2 mb-5 text-xl font-bold tracking-tight">
        {t("titulo")}
      </h1>
      <AbrirCatalogo conCuenta={conCuenta} />
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-bold">{t("universidades")}</h2>
        <ListaCatalogo
          entradas={universidades.map((u) => ({
            ...u,
            href: `/catalogo/universidades/${u.id}`,
          }))}
        />
      </section>
    </>
  );
}
