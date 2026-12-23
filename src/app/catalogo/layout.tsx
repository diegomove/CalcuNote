import { getFormatter, getTranslations } from "next-intl/server";

import origen from "@/server/catalogo/origen.json";

/** Las páginas del catálogo, con la cita de la fuente que piden sus condiciones (ADR-0022). */
export default async function PlantillaCatalogo({
  children,
}: LayoutProps<"/catalogo">) {
  const t = await getTranslations("Catalogo");
  const formato = await getFormatter();
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pt-6 pb-8 sm:px-8 sm:pt-10">
      <main className="flex-1">{children}</main>
      <footer className="mt-12 text-sm text-texto-suave">
        {t("origen", {
          fecha: formato.dateTime(new Date(origen.consultado), {
            dateStyle: "long",
            timeZone: "UTC",
          }),
        })}
      </footer>
    </div>
  );
}
