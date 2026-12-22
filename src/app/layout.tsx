import type { Metadata } from "next";
import { Chivo, Chivo_Mono } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { ProveedorComprobacion } from "@/components/ui";
import { leerEntorno } from "@/server/entorno";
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
            {children}
          </ProveedorComprobacion>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
