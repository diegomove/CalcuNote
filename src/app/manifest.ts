import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

/**
 * Para instalar la app en el móvil o en el ordenador (issue #24). Los iconos
 * salen de `npm run iconos`; el mismo sirve recortado en círculo (maskable).
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations("Metadatos");
  const icono = (lado: number, purpose: "any" | "maskable") => ({
    src: `/icono-${lado}.png`,
    sizes: `${lado}x${lado}`,
    type: "image/png",
    purpose,
  });
  return {
    id: "/",
    name: "CalcuNote",
    short_name: "CalcuNote",
    description: t("descripcion"),
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // La pantalla mientras se abre. No admite tema oscuro.
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [icono(192, "any"), icono(512, "any"), icono(512, "maskable")],
  };
}
