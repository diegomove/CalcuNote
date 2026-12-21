"use client";

import { useTranslations } from "next-intl";
import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import {
  Acciones,
  Boton,
  BotonLapiz,
  Campo,
  CampoSelector,
  PanelHoja,
} from "@/components/ui";
import type { SemestreDeLista } from "@/server/semestres/consultas";
import {
  borrarSemestre,
  crearSemestre,
  editarSemestre,
  type EstadoCrearSemestre,
} from "@/server/semestres/acciones";

const inicial: EstadoCrearSemestre = { creados: 0 };

/** Las carreras entre las que elegir (solo se pregunta si hay más de una). */
type Carreras = { id: string; nombre: string }[];

/** El botón «Nuevo semestre» y el panel que abre para crearlo. */
export function NuevoSemestre({
  carreras = [],
  carreraPorDefecto,
}: {
  carreras?: Carreras;
  /** La carrera reciente (issue #47): la que sale elegida. */
  carreraPorDefecto?: string;
}) {
  const t = useTranslations("Semestres");
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <>
      <Boton onClick={() => setAbierto(true)}>{t("nuevo")}</Boton>
      <PanelHoja abierto={abierto} alCerrar={cerrar} titulo={t("nuevo")}>
        <FormularioSemestre
          accion={crearSemestre}
          carreras={carreras}
          carreraInicial={carreraPorDefecto}
          textoEnviar={t("crear")}
          textoEnviando={t("creando")}
          alGuardar={cerrar}
          alCancelar={cerrar}
        />
      </PanelHoja>
    </>
  );
}

/**
 * El lápiz de una fila de la lista y el panel que abre: cambiar el nombre y
 * el curso, o eliminar el semestre (con confirmación).
 */
export function EditarSemestre({
  semestre,
  carreras = [],
  className,
}: {
  semestre: SemestreDeLista;
  carreras?: Carreras;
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
      <BotonLapiz
        etiqueta={t("editarDe", { nombre: semestre.nombre })}
        onClick={() => setAbierto(true)}
        className={className}
      />
      <PanelHoja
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
            carreras={carreras}
            carreraInicial={semestre.carreraId}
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
      </PanelHoja>
    </>
  );
}

/**
 * Nombre y curso de un semestre, con una Server Action (crear o editar). Si
 * hay un error, lo escrito se conserva.
 */
function FormularioSemestre({
  accion,
  id,
  carreras,
  carreraInicial,
  valoresIniciales,
  textoEnviar,
  textoEnviando,
  alGuardar,
  alCancelar,
  extra,
}: {
  accion: typeof crearSemestre;
  id?: string;
  carreras: Carreras;
  carreraInicial?: string;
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
      {carreras.length > 1 && (
        <CampoSelector
          id={`${idCampos}-carrera`}
          name="carreraId"
          etiqueta={t("carreraCampo")}
          defaultValue={carreraInicial}
          opciones={carreras.map((c) => ({ valor: c.id, texto: c.nombre }))}
        />
      )}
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
