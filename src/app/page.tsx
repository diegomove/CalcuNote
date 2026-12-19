import { useTranslations } from "next-intl";

export default function Inicio() {
  const t = useTranslations("Inicio");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 px-6">
      <h1 className="text-4xl font-semibold tracking-tight">{t("titulo")}</h1>
      <p className="text-lg text-zinc-600 dark:text-zinc-400">
        {t("subtitulo")}
      </p>
      <p className="text-sm text-zinc-500">{t("enConstruccion")}</p>
    </main>
  );
}
