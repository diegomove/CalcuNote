"use client";

import { useEffect, useState } from "react";

/** Lo que se espera desde la última tecla antes de buscar. */
const ESPERA_MS = 200;

/**
 * Lee una ruta de la API y la vuelve a leer cuando cambia (p. ej. al escribir
 * en un buscador). Mientras llega lo nuevo se conserva lo anterior. Con
 * `ruta` null no pide nada.
 */
export function useConsulta<T>(ruta: string | null, esperar: boolean) {
  const [intento, setIntento] = useState(0);
  const [cargado, setCargado] = useState<{ ruta: string; datos: T | null }>();

  useEffect(() => {
    if (ruta === null) return;
    // Al seguir escribiendo se cancela lo anterior: una respuesta lenta nunca
    // tapa a otra más reciente.
    const control = new AbortController();
    const temporizador = setTimeout(
      async () => {
        let datos: T | null = null;
        try {
          const respuesta = await fetch(ruta, { signal: control.signal });
          if (respuesta.ok) datos = await respuesta.json();
        } catch {
          // Sin conexión: se avisa y se puede reintentar.
        }
        if (!control.signal.aborted) setCargado({ ruta, datos });
      },
      esperar ? ESPERA_MS : 0,
    );
    return () => {
      clearTimeout(temporizador);
      control.abort();
    };
  }, [ruta, esperar, intento]);

  return {
    /** undefined: aún no ha llegado nada; `datos` null: ha fallado. */
    cargado,
    cargando: ruta !== null && cargado?.ruta !== ruta,
    /** Vuelve a pedir lo mismo. */
    repetir: () => setIntento((n) => n + 1),
  };
}
