import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { Volver } from "@/components/catalogo/lista";
import { CambiarCookies } from "@/components/cookies/aviso";
import { leerConsentimiento } from "@/server/cookies/consultas";
import { leerEntorno } from "@/server/entorno";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Cookies");
  return { title: `${t("titulo")} · CalcuNote` };
}

/**
 * Qué se guarda en el navegador y para qué, y cambiar la respuesta al aviso
 * (issue #22). Enlazada desde el pie de todas las páginas.
 */
export default async function PaginaCookies() {
  const t = await getTranslations("Cookies");
  const consentimiento = await leerConsentimiento();
  const conAnalitica = Boolean(leerEntorno().POSTHOG_KEY);
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-8 sm:px-8 sm:pt-10">
      <Volver href="/" texto={t("volver")} />
      <h1 className="mt-2 text-xl font-bold tracking-tight">{t("titulo")}</h1>
      {/* Sin respuesta, los botones están en el aviso, aquí mismo abajo. */}
      <div className="mt-4 empty:hidden">
        {!conAnalitica ? (
          <p className="text-md font-semibold">{t("apagada")}</p>
        ) : (
          consentimiento && <CambiarCookies actual={consentimiento} />
        )}
      </div>

      <section className="mt-6">
        <h2 className="text-lg font-bold">{t("analitica.titulo")}</h2>
        <p className="mt-2 text-md">{t("analitica.que")}</p>
        <p className="mt-2 text-md">{t("analitica.nunca")}</p>
        <p className="mt-2 text-md">{t("analitica.quien")}</p>
        <p className="mt-2 text-md">{t("analitica.cuanto")}</p>
      </section>

      <section className="mt-10">
        <h2 className="text-lg font-bold">{t("necesarias.titulo")}</h2>
        <p className="mt-2 text-md">{t("necesarias.que")}</p>
        <dl className="mt-3 border-t border-linea">
          {(
            ["sesion", "respuesta", "carrera", "traspaso", "turnstile"] as const
          ).map((c) => (
            <div key={c} className="border-b border-linea py-3">
              <dt className="text-md font-semibold">
                {t(`necesarias.${c}.nombre`)}
              </dt>
              <dd className="text-md text-texto-suave">
                {t(`necesarias.${c}.que`)}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
