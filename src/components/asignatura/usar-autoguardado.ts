"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { medir } from "@/analitica/medir";
import {
  cambiosDelPanel,
  conValores,
  valoresDelPanel,
  type Asignatura,
  type Conflicto,
  type ValoresPanel,
} from "@/domain";
import { guardarNotas } from "@/server/asignaturas/acciones";

const ESPERA_MS = 500;
const REINTENTO_MS = 3000;

/**
 * Guarda las notas de una asignatura sin botón: medio segundo después del
 * último cambio. Nunca hay dos envíos a la vez (si cambias algo mientras se
 * guarda, al acabar se envía lo último), y si falla se reintenta.
 *
 * Con la asignatura abierta en dos sitios (issue #10) solo se envía lo que se
 * ha cambiado aquí, y el servidor lo junta con lo guardado: lo que llegue de
 * otro sitio se pasa a `alRecibir`, y si la misma nota se puso distinta en
 * los dos, queda en `conflictos` hasta que el usuario elija.
 */
export function useAutoguardado(
  asignaturaId: string,
  inicial: Asignatura,
  alRecibir: (asignatura: Asignatura) => void,
) {
  const [fallo, setFallo] = useState(false);
  const [conflictos, setConflictos] = useState<Conflicto[]>([]);
  // Lo que hay guardado, hasta donde se sabe aquí.
  const base = useRef(inicial);
  // Lo que muestra el panel ahora mismo.
  const actual = useRef(inicial);
  const pendiente = useRef<Asignatura | null>(null);
  const enviando = useRef(false);
  const notaMedida = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Las notas en conflicto no se envían hasta que se elija.
  const enConflicto = useRef(new Set<string>());
  const recibir = useRef(alRecibir);
  useEffect(() => {
    recibir.current = alRecibir;
  });

  const enviar = useCallback(
    async function enviarPendiente() {
      clearTimeout(temporizador.current);
      if (enviando.current || !pendiente.current) return;
      const arbol = pendiente.current;
      pendiente.current = null;
      const cambios = Object.fromEntries(
        Object.entries(cambiosDelPanel(base.current, arbol)).filter(
          ([clave]) => !enConflicto.current.has(clave),
        ),
      );
      if (Object.keys(cambios).length === 0) return;

      enviando.current = true;
      const r = await guardarNotas(asignaturaId, cambios).catch(
        () => ({ ok: false }) as const,
      );
      enviando.current = false;
      setFallo(!r.ok);
      if (!r.ok) {
        // Se reintenta lo último: lo fallido, salvo que ya haya algo más nuevo.
        pendiente.current ??= arbol;
        temporizador.current = setTimeout(
          () => void enviarPendiente(),
          REINTENTO_MS,
        );
        return;
      }

      // Que se ha puesto una nota, no cuál; una vez por asignatura y visita.
      if (
        !notaMedida.current &&
        Object.values(cambios).some((c) => typeof c.a === "number")
      ) {
        notaMedida.current = true;
        medir({ nombre: "nota_introducida" });
      }

      base.current = r.asignatura;
      for (const c of r.conflictos) enConflicto.current.add(c.clave);
      if (r.conflictos.length > 0)
        setConflictos((antes) => [
          ...antes.filter(
            (a) => !r.conflictos.some((c) => c.clave === a.clave),
          ),
          ...r.conflictos,
        ]);

      // Lo que llega de otro sitio, al panel: salvo lo que se ha tocado aquí
      // desde que se envió, y lo que está en conflicto (se ve lo de aquí).
      const enviado = valoresDelPanel(arbol);
      const ahora = valoresDelPanel(actual.current);
      const nuevos: ValoresPanel = {};
      for (const [clave, valor] of Object.entries(
        valoresDelPanel(r.asignatura),
      )) {
        if (
          !enConflicto.current.has(clave) &&
          ahora[clave] === enviado[clave] &&
          ahora[clave] !== valor
        )
          nuevos[clave] = valor;
      }
      if (Object.keys(nuevos).length > 0) {
        actual.current = conValores(actual.current, nuevos);
        recibir.current(actual.current);
      }

      if (pendiente.current) void enviarPendiente();
    },
    [asignaturaId],
  );

  const guardar = useCallback(
    (arbol: Asignatura) => {
      actual.current = arbol;
      pendiente.current = arbol;
      clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void enviar(), ESPERA_MS);
    },
    [enviar],
  );

  /** Resuelve un conflicto: vale la nota de aquí o la guardada en otro sitio. */
  const resolver = useCallback(
    (clave: string, queda: "mio" | "suyo") => {
      const conflicto = conflictos.find((c) => c.clave === clave);
      if (!conflicto) return;
      enConflicto.current.delete(clave);
      setConflictos((cs) => cs.filter((c) => c.clave !== clave));
      if (queda === "suyo") {
        actual.current = conValores(actual.current, {
          [clave]: conflicto.suyo,
        });
        recibir.current(actual.current);
      } else {
        // Ya no está en conflicto: el siguiente envío lleva la de aquí.
        pendiente.current = actual.current;
        void enviar();
      }
    },
    [conflictos, enviar],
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

  return { guardar, guardarYa: enviar, fallo, conflictos, resolver };
}
