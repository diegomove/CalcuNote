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

import { medir } from "@/analitica/medir";
import {
  Acciones,
  ComprobacionHumana,
  Boton,
  BotonLapiz,
  Campo,
  CampoSelector,
  PanelHoja,
} from "@/components/ui";
import type { ParaTraer, SemestreDeLista } from "@/server/semestres/consultas";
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
  paraTraer = {},
}: {
  carreras?: Carreras;
  /** La carrera actual (issue #47): la que sale elegida. */
  carreraPorDefecto?: string;
  /** Por carrera, lo que se puede traer de su último semestre (#43). */
  paraTraer?: Record<string, ParaTraer>;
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
          paraTraer={paraTraer}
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
  paraTraer = {},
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
  paraTraer?: Record<string, ParaTraer>;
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
  // La carrera elegida decide qué se ofrece traer.
  const [carrera, setCarrera] = useState(carreraInicial);
  const traer = carrera ? paraTraer[carrera] : undefined;

  useEffect(() => {
    if (estado.creados > 0 && !id) medir({ nombre: "semestre_creado" });
  }, [estado.creados, id]);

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
          value={carrera}
          onChange={(e) => setCarrera(e.target.value)}
          opciones={carreras.map((c) => ({ valor: c.id, texto: c.nombre }))}
        />
      )}
      {traer && (
        // Una clave por carrera: al cambiarla, las casillas empiezan de cero.
        <fieldset key={carrera} className="flex flex-col">
          <legend className="text-md font-semibold text-texto">
            {t("traer.titulo", { semestre: traer.semestre })}
          </legend>
          <p className="mt-1 mb-1 text-sm text-texto-suave">
            {t("traer.ayuda")}
          </p>
          {traer.asignaturas.map((a) => (
            <label key={a.id} className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                name="traer"
                value={a.id}
                defaultChecked={a.suspensa}
                className="size-4.5 shrink-0 accent-accion"
              />
              <span className="min-w-0 flex-1 break-words">{a.nombre}</span>
              <span className="text-sm text-texto-suave">
                {a.suspensa ? t("traer.suspendida") : t("traer.enCurso")}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <ComprobacionHumana reinicio={estado} />
      {errores?.general && (
        <p role="alert" className="text-md text-alerta">
          {t(`errores.${errores.general}`)}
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
