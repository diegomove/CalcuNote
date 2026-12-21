"use client";

import { useTranslations } from "next-intl";
import {
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { Boton, Campo, unir } from "@/components/ui";
import type { SemestreDeLista } from "@/server/semestres/consultas";
import {
  borrarSemestre,
  crearSemestre,
  editarSemestre,
  type EstadoCrearSemestre,
} from "@/server/semestres/acciones";

const inicial: EstadoCrearSemestre = { creados: 0 };

/** El botón «Nuevo semestre» y el panel que abre para crearlo. */
export function NuevoSemestre() {
  const t = useTranslations("Semestres");
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <>
      <Boton onClick={() => setAbierto(true)}>{t("nuevo")}</Boton>
      <PanelSemestre abierto={abierto} alCerrar={cerrar} titulo={t("nuevo")}>
        <FormularioSemestre
          accion={crearSemestre}
          textoEnviar={t("crear")}
          textoEnviando={t("creando")}
          alGuardar={cerrar}
          alCancelar={cerrar}
        />
      </PanelSemestre>
    </>
  );
}

/**
 * El lápiz de una fila de la lista y el panel que abre: cambiar el nombre y
 * el curso, o eliminar el semestre (con confirmación).
 */
export function EditarSemestre({
  semestre,
  className,
}: {
  semestre: SemestreDeLista;
  className?: string;
}) {
  const t = useTranslations("Semestres");
  const [abierto, setAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [fallo, setFallo] = useState(false);
  const [borrando, empezar] = useTransition();
  const cerrar = () => {
    setAbierto(false);
    setConfirmando(false);
    setFallo(false);
  };

  const eliminar = () =>
    empezar(async () => {
      const { ok } = await borrarSemestre(semestre.id);
      if (ok) cerrar();
      else setFallo(true);
    });

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        aria-label={t("editarDe", { nombre: semestre.nombre })}
        className={unir(
          "inline-flex size-11 shrink-0 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-texto",
          className,
        )}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4.5">
          <path
            d="M10.5 2.5l3 3L5.5 13.5 2 14l.5-3.5 8-8zM9 4l3 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <PanelSemestre
        abierto={abierto}
        alCerrar={cerrar}
        titulo={
          confirmando
            ? t("confirmarTitulo", { nombre: semestre.nombre })
            : t("editar")
        }
      >
        {confirmando ? (
          <div className="flex flex-col gap-4">
            <p className="text-md text-texto-suave">
              {t("confirmarTexto", { asignaturas: semestre.asignaturas })}
            </p>
            {fallo && (
              <p role="alert" className="text-md text-alerta">
                {t("errores.borrar")}
              </p>
            )}
            <Acciones>
              <Boton
                variante="secundario"
                onClick={() => setConfirmando(false)}
              >
                {t("cancelar")}
              </Boton>
              <Boton variante="peligro" disabled={borrando} onClick={eliminar}>
                {borrando ? t("eliminando") : t("eliminar")}
              </Boton>
            </Acciones>
          </div>
        ) : (
          <FormularioSemestre
            accion={editarSemestre}
            id={semestre.id}
            valoresIniciales={{
              nombre: semestre.nombre,
              cursoAcademico: semestre.cursoAcademico ?? "",
            }}
            textoEnviar={t("guardar")}
            textoEnviando={t("guardando")}
            alGuardar={cerrar}
            alCancelar={cerrar}
            extra={
              <button
                type="button"
                onClick={() => setConfirmando(true)}
                className="inline-flex min-h-11 items-center self-start text-md font-semibold text-alerta underline-offset-4 hover:underline sm:mr-auto"
              >
                {t("eliminarSemestre")}
              </button>
            }
          />
        )}
      </PanelSemestre>
    </>
  );
}

/**
 * Panel de un semestre: un <dialog> nativo (atrapa el foco, Esc lo cierra).
 * En el móvil sale desde abajo; en escritorio, centrado. El contenido solo
 * existe mientras está abierto, así que cada vez empieza de cero.
 */
function PanelSemestre({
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

function Acciones({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
      {children}
    </div>
  );
}

/**
 * Nombre y curso de un semestre, con una Server Action (crear o editar). Si
 * hay un error, lo escrito se conserva.
 */
function FormularioSemestre({
  accion,
  id,
  valoresIniciales,
  textoEnviar,
  textoEnviando,
  alGuardar,
  alCancelar,
  extra,
}: {
  accion: typeof crearSemestre;
  id?: string;
  valoresIniciales?: { nombre: string; cursoAcademico: string };
  textoEnviar: string;
  textoEnviando: string;
  alGuardar: () => void;
  alCancelar: () => void;
  /** Otra acción a la izquierda de los botones (p. ej. eliminar). */
  extra?: ReactNode;
}) {
  const t = useTranslations("Semestres");
  const [estado, enviar, enviando] = useActionState(accion, inicial);
  const { errores } = estado;
  const valores = estado.valores ?? valoresIniciales;
  const idCampos = useId();

  // Guardado: se cierra el panel (la lista ya lo muestra).
  useEffect(() => {
    if (estado.creados > 0) alGuardar();
  }, [estado.creados, alGuardar]);

  return (
    <form action={enviar} className="flex flex-col gap-4" noValidate>
      {id && <input type="hidden" name="id" value={id} />}
      <Campo
        id={`${idCampos}-nombre`}
        name="nombre"
        etiqueta={t("nombre")}
        defaultValue={valores?.nombre}
        error={errores?.nombre && t("errores.nombre")}
        autoComplete="off"
        maxLength={80}
        required
      />
      <Campo
        id={`${idCampos}-curso`}
        name="cursoAcademico"
        etiqueta={t("curso")}
        ayuda={t("cursoAyuda")}
        defaultValue={valores?.cursoAcademico}
        error={errores?.cursoAcademico && t("errores.cursoAcademico")}
        // Sin inputMode="numeric": el teclado numérico del iPhone no tiene guion.
        autoComplete="off"
      />
      {errores?.general && (
        <p role="alert" className="text-md text-alerta">
          {t("errores.guardar")}
        </p>
      )}
      <Acciones>
        {extra}
        <Boton variante="secundario" onClick={alCancelar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" disabled={enviando}>
          {enviando ? textoEnviando : textoEnviar}
        </Boton>
      </Acciones>
    </form>
  );
}
