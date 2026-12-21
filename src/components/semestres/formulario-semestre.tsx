"use client";

import { useTranslations } from "next-intl";
import { useActionState, useEffect, useRef, useState } from "react";

import { Boton, Campo, unir } from "@/components/ui";
import {
  crearSemestre,
  type EstadoCrearSemestre,
} from "@/server/semestres/acciones";

const inicial: EstadoCrearSemestre = { creados: 0 };

/**
 * El botón «Nuevo semestre» y el panel que abre para crearlo: un <dialog>
 * nativo (atrapa el foco, Esc lo cierra). En el móvil sale desde abajo.
 */
export function NuevoSemestre() {
  const t = useTranslations("Semestres");
  const [abierto, setAbierto] = useState(false);
  // Cada vez que se abre, el formulario empieza de cero.
  const [vez, setVez] = useState(0);
  const dialogo = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <>
      <Boton
        onClick={() => {
          setVez((v) => v + 1);
          setAbierto(true);
        }}
      >
        {t("nuevo")}
      </Boton>
      <dialog
        ref={dialogo}
        aria-labelledby="nuevo-semestre-titulo"
        onCancel={(e) => {
          e.preventDefault();
          setAbierto(false);
        }}
        // Un toque en el velo (fuera del panel) también lo cierra.
        onClick={(e) => {
          if (e.target === e.currentTarget) setAbierto(false);
        }}
        className={unir(
          // Móvil: hoja desde abajo. Escritorio: panel centrado.
          "mx-0 mt-auto mb-0 w-full max-w-none rounded-t-panel border-t border-linea bg-panel p-0 text-texto backdrop:bg-velo",
          "sm:m-auto sm:max-w-md sm:rounded-panel sm:border",
          "transition-[opacity,translate] duration-(--duracion-media) ease-salida starting:open:translate-y-4 starting:open:opacity-0",
        )}
      >
        {abierto && (
          <div className="px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-6">
            <h2 id="nuevo-semestre-titulo" className="mb-4 text-lg font-bold">
              {t("nuevo")}
            </h2>
            <FormularioSemestre
              key={vez}
              alCrear={() => setAbierto(false)}
              alCancelar={() => setAbierto(false)}
            />
          </div>
        )}
      </dialog>
    </>
  );
}

/**
 * Formulario para crear un semestre (un <form> con una Server Action). Si hay
 * un error, lo escrito se conserva.
 */
function FormularioSemestre({
  alCrear,
  alCancelar,
}: {
  alCrear: () => void;
  alCancelar: () => void;
}) {
  const t = useTranslations("Semestres");
  const [estado, enviar, enviando] = useActionState(crearSemestre, inicial);
  const { errores, valores } = estado;

  // Creado: se cierra el panel (la lista ya lo muestra).
  useEffect(() => {
    if (estado.creados > 0) alCrear();
  }, [estado.creados, alCrear]);

  return (
    <form action={enviar} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-4">
        <Campo
          id="semestre-nombre"
          name="nombre"
          etiqueta={t("nombre")}
          defaultValue={valores?.nombre}
          error={errores?.nombre && t("errores.nombre")}
          autoComplete="off"
          maxLength={80}
          required
        />
        <Campo
          id="semestre-curso"
          name="cursoAcademico"
          etiqueta={t("curso")}
          ayuda={t("cursoAyuda")}
          defaultValue={valores?.cursoAcademico}
          error={errores?.cursoAcademico && t("errores.cursoAcademico")}
          // Sin inputMode="numeric": el teclado numérico del iPhone no tiene guion.
          autoComplete="off"
        />
      </div>
      {errores?.general && (
        <p role="alert" className="text-md text-alerta">
          {t("errores.guardar")}
        </p>
      )}
      <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Boton variante="secundario" onClick={alCancelar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" disabled={enviando}>
          {enviando ? t("creando") : t("crear")}
        </Boton>
      </div>
    </form>
  );
}
