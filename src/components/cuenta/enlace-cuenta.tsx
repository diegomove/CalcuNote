import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { aliasParaCabecera } from "@/server/cuenta/consultas";

/** El acceso a la cuenta (issue #13): «Entrar», o el alias si ya la tiene. */
export async function EnlaceCuenta() {
  const t = await getTranslations("Cuenta");
  const cabecera = await aliasParaCabecera();
  return (
    <Link
      href="/cuenta"
      className="inline-flex min-h-11 min-w-0 items-center text-md text-enlace underline-offset-4 hover:underline"
    >
      <span className="truncate">
        {cabecera.conCuenta ? (cabecera.alias ?? t("titulo")) : t("entrar")}
      </span>
    </Link>
  );
}
