"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { Asignatura } from "@/domain";
import { guardarNotas } from "@/server/asignaturas/acciones";

const ESPERA_MS = 500;
const REINTENTO_MS = 3000;

/**
 * Guarda las notas de una asignatura sin botón: medio segundo después del
 * último cambio. Nunca hay dos envíos a la vez (si cambias algo mientras se
 * guarda, al acabar se envía lo último), y si falla se reintenta.
 * Devuelve `guardar`, `guardarYa` (envía lo pendiente sin esperar) y si el
 * último intento ha fallado.
 */
export function useAutoguardado(asignaturaId: string) {
  const [fallo, setFallo] = useState(false);
  const pendiente = useRef<Asignatura | null>(null);
  const enviando = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const enviar = useCallback(
    async function enviarPendiente() {
      clearTimeout(temporizador.current);
      if (enviando.current || !pendiente.current) return;
      const arbol = pendiente.current;
      pendiente.current = null;
      enviando.current = true;
      const { ok } = await guardarNotas(asignaturaId, arbol).catch(() => ({
        ok: false,
      }));
      enviando.current = false;
      setFallo(!ok);
      if (!ok) {
        // Se reintenta lo último: lo fallido, salvo que ya haya algo más nuevo.
        pendiente.current ??= arbol;
        temporizador.current = setTimeout(
          () => void enviarPendiente(),
          REINTENTO_MS,
        );
      } else if (pendiente.current) {
        void enviarPendiente();
      }
    },
    [asignaturaId],
  );

  const guardar = useCallback(
    (arbol: Asignatura) => {
      pendiente.current = arbol;
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void enviar(), ESPERA_MS);
    },
    [enviar],
  );

  // Al ocultar la pestaña (cambiar de app, cerrar) se envía lo pendiente ya.
  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === "hidden") void enviar();
    };
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      document.removeEventListener("visibilitychange", alOcultar);
      void enviar();
    };
  }, [enviar]);

  return { guardar, guardarYa: enviar, fallo };
}
