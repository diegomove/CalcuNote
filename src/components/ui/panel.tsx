"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

import { unir } from "./unir";

/**
 * Un panel con título: un <dialog> nativo (atrapa el foco, Esc lo cierra).
 * En el móvil sale desde abajo; en escritorio, centrado. El contenido solo
 * existe mientras está abierto, así que cada vez empieza de cero.
 */
export function PanelHoja({
  abierto,
  alCerrar,
  titulo,
  children,
}: {
  abierto: boolean;
  alCerrar: () => void;
  titulo: string;
  children: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={dialogo}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
      // Un toque en el velo (fuera del panel) también lo cierra.
      onClick={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
      className={unir(
        "mx-0 mt-auto mb-0 w-full max-w-none rounded-t-panel border-t border-linea bg-panel p-0 text-texto backdrop:bg-velo",
        "sm:m-auto sm:max-w-md sm:rounded-panel sm:border",
        "transition-[opacity,translate] duration-(--duracion-media) ease-salida starting:open:translate-y-4 starting:open:opacity-0",
      )}
    >
      {abierto && (
        <div className="px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
          <h2 id={idTitulo} className="mb-4 text-lg font-bold">
            {titulo}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Acciones({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
      {children}
    </div>
  );
}
