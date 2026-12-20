import { useTranslations } from "next-intl";

export default function Inicio() {
  const t = useTranslations("Inicio");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t("titulo")}</h1>
      <p className="text-lg text-texto-suave">{t("subtitulo")}</p>
      <p className="text-sm text-texto-suave">{t("enConstruccion")}</p>
    </main>
  );
}
