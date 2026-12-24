import { useTranslations } from "next-intl";
import Link from "next/link";

import type { Diferencia } from "@/domain";
import type { PropuestaResumida } from "@/server/propuestas/consultas";

const numero = (n: number) => new Intl.NumberFormat("es-ES").format(n);

/** Las propuestas, en la cuenta: las que esperan respuesta y las enviadas (issue #67). */
export function ListaPropuestas({
  propuestas,
}: {
  propuestas: PropuestaResumida[];
}) {
  const t = useTranslations("Propuestas");
  return (["recibidas", "enviadas"] as const).map((cuales) => {
    const suyas = propuestas.filter(
      (p) => p.recibida === (cuales === "recibidas"),
    );
    if (suyas.length === 0) return null;
    return (
      <section key={cuales} aria-label={t(cuales)} className="mt-10">
        <h2 className="mb-3 text-lg font-bold">{t(cuales)}</h2>
        <ul className="border-t border-linea">
          {suyas.map((p) => (
            <li key={p.id} className="border-b border-linea">
              <Link
                href={`/propuestas/${p.id}`}
                className="flex min-h-14 flex-col justify-center gap-0.5 py-3 break-words transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover"
              >
                <span className="text-base font-semibold">{p.asignatura}</span>
                <span className="text-sm text-texto-suave">
                  {[
                    p.alias &&
                      t(p.recibida ? "de" : "para", { alias: p.alias }),
                    !p.recibida && t(`estados.${p.estado}`),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

/** Qué cambia con una propuesta, línea a línea. */
export function ListaCambios({ cambios }: { cambios: Diferencia[] }) {
  const t = useTranslations("Propuestas");
  const tp = useTranslations("Plantilla");

  /** Lo de antes y lo de después, o solo uno si no lo tenía o se quita. */
  const valores = (c: Diferencia): [string | null, string | null] => {
    switch (c.tipo) {
      case "peso":
        return [c.antes, c.despues].map((v) =>
          v === null ? null : `${numero(v)} %`,
        ) as [string | null, string | null];
      case "minimo":
        return [
          c.antes === null ? null : numero(c.antes),
          c.despues === null ? t("sinMinimo") : numero(c.despues),
        ];
      case "tope":
      case "creditos":
      case "escalaMin":
      case "escalaMax":
      case "escalaAprobado":
      case "escalaDecimales":
        return [
          c.antes === null ? null : numero(c.antes),
          c.despues === null ? null : numero(c.despues),
        ];
      case "nombre":
      case "nombreForma":
        return [c.antes, c.despues];
      case "bloque":
        return [
          c.antes ?? t("fueraDeBloques"),
          c.despues ?? t("fueraDeBloques"),
        ];
      case "bonus":
        return [c.antes, c.despues].map(
          (b) =>
            b &&
            `${b.nombre} (${tp("bonus", { porcentaje: numero(b.porcentaje) })})`,
        ) as [string | null, string | null];
      case "modo":
        return [
          c.antes && tp(`modos.${c.antes}`),
          c.despues && tp(`modos.${c.despues}`),
        ];
      default:
        return [null, null];
    }
  };

  return (
    <ul>
      {cambios.map((c, i) => {
        const [antes, despues] = valores(c);
        const forma = c.tipo === "nombreForma" ? undefined : c.forma;
        return (
          <li
            key={i}
            className="flex flex-col gap-0.5 border-t border-linea py-2.5 text-md break-words first:border-t-0"
          >
            <span className="font-semibold">
              {[c.elemento ?? t("asignatura"), forma]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <span>
              {t(`cambios.${c.tipo}`)}
              {(antes !== null || despues !== null) && ": "}
              {antes !== null && (
                <del className="text-texto-suave">
                  <span className="sr-only">{t("antes")} </span>
                  {antes}
                </del>
              )}
              {antes !== null && despues !== null && (
                <span aria-hidden> → </span>
              )}
              {despues !== null && (
                <ins className="font-semibold no-underline">
                  <span className="sr-only">{t("despues")} </span>
                  {despues}
                </ins>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
