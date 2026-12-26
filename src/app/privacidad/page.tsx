import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Volver } from "@/components/catalogo/lista";

const CONTACTO = "diegomove@gmail.com";
const ENLACE = "text-enlace underline underline-offset-4";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Privacidad");
  return { title: `${t("titulo")} · CalcuNote` };
}

/**
 * La política de privacidad (issue #24), con lo que pide el artículo 13 del
 * RGPD. Si cambia lo que se guarda, quién lo recibe o cuánto dura, hay que
 * cambiarla, y también su fecha.
 */
export default async function PaginaPrivacidad() {
  const t = await getTranslations("Privacidad");
  const marcas = {
    email: (texto: ReactNode) => (
      <a href={`mailto:${CONTACTO}`} className={ENLACE}>
        {texto}
      </a>
    ),
    cuenta: (texto: ReactNode) => (
      <Link href="/cuenta" className={ENLACE}>
        {texto}
      </Link>
    ),
    cookies: (texto: ReactNode) => (
      <Link href="/cookies" className={ENLACE}>
        {texto}
      </Link>
    ),
    aepd: (texto: ReactNode) => (
      <a href="https://www.aepd.es" className={ENLACE}>
        {texto}
      </a>
    ),
    contacto: CONTACTO,
  };
  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-6 pb-8 sm:px-8 sm:pt-10">
      <Volver href="/" texto={t("volver")} />
      <h1 className="mt-2 text-xl font-bold tracking-tight">{t("titulo")}</h1>
      <p className="mt-1 text-sm text-texto-suave">{t("fecha")}</p>
      <p className="mt-4 text-md">{t.rich("responsable", marcas)}</p>

      <Seccion titulo={t("datos.titulo")}>
        <Lista
          filas={(
            ["notas", "cuenta", "publico", "sesion", "errores", "uso"] as const
          ).map((c) => ({
            nombre: t(`datos.${c}.nombre`),
            que: t.rich(`datos.${c}.que`, marcas),
          }))}
        />
        <p className="mt-3 text-md">{t("datos.no")}</p>
      </Seccion>

      <Seccion titulo={t("base.titulo")}>
        <p className="mt-2 text-md">{t("base.servicio")}</p>
        <p className="mt-2 text-md">{t("base.interes")}</p>
        <p className="mt-2 text-md">{t.rich("base.permiso", marcas)}</p>
      </Seccion>

      <Seccion titulo={t("cuanto.titulo")}>
        <Lista
          filas={(
            [
              "registro",
              "sin",
              "publicado",
              "copias",
              "errores",
              "uso",
            ] as const
          ).map((c) => ({
            nombre: t(`cuanto.${c}.nombre`),
            que: t(`cuanto.${c}.que`),
          }))}
        />
      </Seccion>

      <Seccion titulo={t("quien.titulo")}>
        <p className="mt-2 text-md">{t("quien.que")}</p>
        <Lista
          filas={(
            [
              "supabase",
              "vercel",
              "resend",
              "google",
              "cloudflare",
              "sentry",
              "posthog",
            ] as const
          ).map((c) => ({
            nombre: t(`quien.${c}.nombre`),
            que: t(`quien.${c}.que`),
          }))}
        />
        <p className="mt-3 text-md">{t("quien.fuera")}</p>
      </Seccion>

      <Seccion titulo={t("derechos.titulo")}>
        <p className="mt-2 text-md">{t.rich("derechos.tu", marcas)}</p>
        <p className="mt-2 text-md">{t.rich("derechos.escribe", marcas)}</p>
        <p className="mt-2 text-md">{t.rich("derechos.aepd", marcas)}</p>
      </Seccion>

      <Seccion titulo={t("menores.titulo")}>
        <p className="mt-2 text-md">{t("menores.que")}</p>
      </Seccion>

      <Seccion titulo={t("cambios.titulo")}>
        <p className="mt-2 text-md">{t("cambios.que")}</p>
      </Seccion>
    </main>
  );
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

function Lista({ filas }: { filas: { nombre: string; que: ReactNode }[] }) {
  return (
    <dl className="mt-3 border-t border-linea">
      {filas.map(({ nombre, que }) => (
        <div key={nombre} className="border-b border-linea py-3">
          <dt className="text-md font-semibold">{nombre}</dt>
          <dd className="text-md text-texto-suave">{que}</dd>
        </div>
      ))}
    </dl>
  );
}
