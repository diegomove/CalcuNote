import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Una lista del catálogo: de enlaces (con `href`), de botones (con `alElegir`,
 * dentro de la ventana) o solo de texto. Los nombres largos se parten, no se
 * cortan.
 */
export function ListaCatalogo({
  entradas,
  alElegir,
}: {
  alElegir?: (id: string, nombre: string) => void;
  entradas: {
    id: string;
    nombre: string;
    detalle?: ReactNode;
    sinVerificar?: boolean;
    href?: string;
  }[];
}) {
  return (
    <ul className="border-t border-linea">
      {entradas.map(({ id, nombre, detalle, sinVerificar, href }) => {
        const contenido = (
          <>
            <span className="text-base font-semibold">
              {nombre}
              {sinVerificar && <SinVerificar />}
            </span>
            {detalle && (
              <span className="text-sm text-texto-suave">{detalle}</span>
            )}
          </>
        );
        const clases =
          "flex min-h-14 w-full flex-col justify-center gap-0.5 px-1 py-3 text-left break-words";
        const alPasar =
          "transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover";
        return (
          <li key={id} className="border-b border-linea">
            {href ? (
              // Sin precarga: son decenas de enlaces por página.
              <Link
                href={href}
                prefetch={false}
                className={`${clases} ${alPasar}`}
              >
                {contenido}
              </Link>
            ) : alElegir ? (
              <button
                type="button"
                onClick={() => alElegir(id, nombre)}
                // El anillo de foco, por dentro: la zona que se desplaza lo cortaría.
                className={`${clases} ${alPasar} focus-visible:-outline-offset-3`}
              >
                {contenido}
              </button>
            ) : (
              <div className={clases}>{contenido}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** El enlace al nivel de arriba. */
export function Volver({ href, texto }: { href: string; texto: string }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
    >
      {texto}
    </Link>
  );
}

/** La marca de lo que añadió un usuario y nadie ha revisado (issue #17). */
export function SinVerificar() {
  const t = useTranslations("Catalogo");
  return (
    <>
      {" "}
      <span className="inline-block rounded-control border border-borde-control px-1.5 align-middle text-xs font-normal tracking-normal text-texto-suave">
        {t("sinVerificar")}
      </span>
    </>
  );
}
