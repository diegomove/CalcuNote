"use client";

import { useState } from "react";

import { Nota, unir } from "@/components/ui";

export type TrozoTira = {
  id: string;
  nombre: string;
  /** Peso en la nota final: el ancho relativo del trozo. */
  peso: number;
  /** Nota ya formateada: la del alumno o, en un hueco, la necesaria. */
  texto: string;
  estado: "evaluado" | "pendiente" | "imposible";
};

/**
 * Tira de componentes que hace de borde superior del panel. Cada trozo es tan
 * ancho como lo que pesa. Lo evaluado va en grafito sólido; lo pendiente, en gris claro
 * y con la nota necesaria en azul claro. Los trozos demasiado estrechos se
 * quedan sin número, solo con el color; con un clic se ensanchan y lo
 * enseñan. Es un resumen visual: el detalle accesible está en los campos
 * del panel desplegado.
 */
export function Tira({ trozos }: { trozos: TrozoTira[] }) {
  // El trozo ensanchado con un clic (o un toque); otro clic lo devuelve.
  const [abierto, setAbierto] = useState<string | null>(null);
  return (
    <div aria-hidden="true" className="flex h-13 gap-0.5 bg-linea">
      {trozos.map((t) => (
        <span
          key={t.id}
          title={t.nombre}
          style={{ flexGrow: t.peso }}
          // Solo para el ratón o el dedo: la tira es un resumen visual, y lo
          // mismo está en los campos del panel desplegado. Solo se abren los
          // que esconden algo: los que muestran la mano (la capa de encima).
          onClick={(e) => {
            const esconde =
              getComputedStyle(e.target as Element).cursor === "pointer";
            if (abierto === t.id) setAbierto(null);
            else if (esconde) setAbierto(t.id);
          }}
          className={unir(
            "@container relative flex min-w-0 basis-0 flex-col items-center justify-center overflow-hidden px-0.5 leading-tight",
            // Con un clic, un trozo estrecho se ensancha (los demás encogen)
            // para enseñar su nombre y su nota; otro clic lo cierra.
            abierto === t.id && "min-w-20 cursor-pointer",
            "transition-[min-width,background-color,color] duration-(--duracion-media) ease-salida motion-reduce:transition-none",
            t.estado === "evaluado"
              ? "bg-evaluado text-sobre-evaluado"
              : "bg-pendiente",
            t.estado === "pendiente" && "text-pendiente-texto",
            t.estado === "imposible" && "text-alerta",
          )}
        >
          <span className="w-full truncate text-center text-xs opacity-85 @max-[2.875rem]:hidden">
            {t.nombre}
          </span>
          {/* Si el trozo es tan estrecho que el número no cabe, solo el
              color: así no se monta con el de al lado. */}
          <Nota
            className={unir(
              "text-md @max-[2.5rem]:hidden",
              t.estado === "evaluado" ? "font-semibold" : "font-normal",
            )}
          >
            {t.texto}
          </Nota>
          {/* Encima de todo el trozo: la mano, solo si es tan estrecho que
              esconde el nombre (la misma medida que lo oculta). */}
          <span className="absolute inset-0 @max-[2.875rem]:cursor-pointer" />
        </span>
      ))}
    </div>
  );
}
