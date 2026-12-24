import type { Metadata } from "next";
import { Chivo, Chivo_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import Link from "next/link";
import { connection } from "next/server";
import { EnlaceCuenta } from "@/components/cuenta/enlace-cuenta";
import { ProveedorComprobacion } from "@/components/ui";
import { leerEntorno } from "@/server/entorno";
import { esModerador } from "@/server/moderacion/consultas";
import { haySesion } from "@/server/supabase";

import "./globals.css";

// Tipografía del ADR-0014. next/font descarga las fuentes al compilar y las
// sirve desde nuestro dominio: el navegador no hace peticiones a Google.
// El subconjunto "latin" ya incluye ñ, vocales con tilde, ¿, ¡ y €.
const chivo = Chivo({
  variable: "--font-chivo",
  subsets: ["latin"],
});

const chivoMono = Chivo_Mono({
  variable: "--font-chivo-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadatos");

  return {
    title: t("titulo"),
    description: t("descripcion"),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  // La comprobación de que no es un bot (issue #14): para crear una cuenta
  // anónima (sin sesión) y para pedir un código por email. Depende de cada
  // petición: sin esperarla, Next intentaría pintarlo al compilar, cuando las
  // variables de entorno pueden no estar.
  await connection();
  const { TURNSTILE_SITE_KEY } = leerEntorno();
  const conSesion = TURNSTILE_SITE_KEY ? await haySesion() : true;
  const [modera, t] = await Promise.all([esModerador(), getTranslations()]);

  return (
    <html
      lang={locale}
      className={`${chivo.variable} ${chivoMono.variable} h-full font-sans antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <ProveedorComprobacion
            clave={TURNSTILE_SITE_KEY ?? null}
            conSesion={conSesion}
          >
            {/* Arriba, en todas las páginas: la cuenta y, a quien modera, el
                panel. Se mete en el margen de la página, que ahí está vacío. */}
            <nav
              aria-label={t("Cuenta.accesos")}
              className="relative z-10 -mb-4 flex justify-end gap-5 px-4 sm:px-8"
            >
              {modera && (
                <Link
                  href="/moderacion"
                  className="inline-flex min-h-11 items-center text-md font-semibold text-enlace underline-offset-4 hover:underline"
                >
                  {t("Moderacion.titulo")}
                </Link>
              )}
              <EnlaceCuenta />
            </nav>
            {children}
          </ProveedorComprobacion>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
