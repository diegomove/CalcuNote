"use client";

import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";

import { patronDe } from "@/analitica/limpiar";
import {
  borrarLoGuardado,
  encender,
  identificar,
  medir,
} from "@/analitica/medir";

/** Fuera del componente: si cambiara al pintar, Next repetiría las medidas. */
const medirVelocidad: Parameters<typeof useReportWebVitals>[0] = (m) => {
  if (m.name !== "LCP" && m.name !== "INP" && m.name !== "CLS") return;
  const ruta = new URL(m.navigationURL ?? location.href, location.href);
  medir({
    nombre: "velocidad",
    datos: {
      pagina: patronDe(ruta.pathname),
      medida: m.name,
      valor: Math.round(m.value * 1000) / 1000,
      valoracion: m.rating,
    },
  });
};

/** Mide el uso (issue #22). Solo se pinta si se ha aceptado. */
export function Analitica({
  clave,
  usuarioId,
}: {
  clave: string;
  usuarioId: string | null;
}) {
  const pagina = patronDe(usePathname());
  useEffect(() => {
    encender(clave);
    identificar(usuarioId);
  }, [clave, usuarioId]);
  useEffect(() => {
    medir({ nombre: "pagina_vista", datos: { pagina } });
  }, [pagina]);
  useReportWebVitals(medirVelocidad);
  return null;
}

/**
 * Sin permiso (retirado, caducado o nunca dado): borra lo que quede de antes.
 * Al cargar la página y no al retirarlo, porque PostHog puede volver a
 * escribir mientras se cierra.
 */
export function SinAnalitica() {
  useEffect(borrarLoGuardado, []);
  return null;
}
