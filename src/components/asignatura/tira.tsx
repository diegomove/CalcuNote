"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Nota, unir } from "@/components/ui";

import { juntarTrozos, type Trozo } from "./juntar-trozos";

/** Lo que necesita un número para leerse (px): más estrecho, se junta. */
const MINIMO_PX = 44;
/** Ancho supuesto antes de medir: el del panel en un móvil. */
const ANCHO_INICIAL = 358;

/**
 * Tira de componentes que hace de borde superior del panel. Cada trozo es tan
 * ancho como lo que pesa. Lo evaluado va en grafito sólido; lo pendiente, en
 * gris claro y con la nota necesaria en azul claro. Los trozos que no caben se
 * juntan con sus vecinos del mismo estado (`juntarTrozos`). Es un resumen
 * visual: el detalle accesible está en los campos del panel desplegado.
 */
export function Tira({
  trozos,
  formatear,
}: {
  trozos: Trozo[];
  formatear: (trozo: Trozo) => string;
}) {
  const t = useTranslations("Asignatura");
  const ref = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(ANCHO_INICIAL);

  useEffect(() => {
    const tira = ref.current;
    if (!tira) return;
    const observador = new ResizeObserver(([entrada]) => {
      if (entrada) setAncho(entrada.contentRect.width);
    });
    observador.observe(tira);
    return () => observador.disconnect();
  }, []);

  // Cada separación (2 px) le quita sitio a los trozos.
  const util = ancho - 2 * Math.max(trozos.length - 1, 0);
  const visibles = juntarTrozos(trozos, util, MINIMO_PX);

  return (
    <div ref={ref} aria-hidden="true" className="flex h-13 gap-0.5 bg-linea">
      {visibles.map((trozo) => (
        <span
          key={trozo.id}
          title={trozo.juntos?.join(", ") ?? trozo.nombre}
          style={{ flexGrow: trozo.peso }}
          className={unir(
            "@container flex min-w-0 basis-0 flex-col items-center justify-center overflow-hidden px-0.5 leading-tight",
            "transition-colors duration-(--duracion-media) ease-salida",
            trozo.estado === "evaluado"
              ? "bg-evaluado text-sobre-evaluado"
              : "bg-pendiente",
            trozo.estado === "pendiente" && "text-pendiente-texto",
            trozo.estado === "imposible" && "text-alerta",
          )}
        >
          <span className="w-full truncate text-center text-xs opacity-85 @max-[2.875rem]:hidden">
            {trozo.juntos && !/\D/.test(trozo.nombre)
              ? t("elementos", { n: trozo.juntos.length })
              : trozo.nombre}
          </span>
          {/* Si ni junto cabe, solo el color: el número no se monta. */}
          <Nota
            className={unir(
              "text-md @max-[2.5rem]:hidden",
              trozo.estado === "evaluado" ? "font-semibold" : "font-normal",
            )}
          >
            {formatear(trozo)}
          </Nota>
        </span>
      ))}
    </div>
  );
}
