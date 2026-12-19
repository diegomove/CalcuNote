import { getRequestConfig } from "next-intl/server";

// Por ahora solo hay castellano y el idioma no va en la URL.
// Si se añaden idiomas, aquí se decidirá cuál usar en cada petición.
export const idiomaPorDefecto = "es";

export default getRequestConfig(async () => {
  const locale = idiomaPorDefecto;

  return {
    locale,
    // Fija la zona horaria: en Vercel el servidor está en UTC y las fechas
    // saldrían distintas en el servidor y en el navegador.
    timeZone: "Europe/Madrid",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
