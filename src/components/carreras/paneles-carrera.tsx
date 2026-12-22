"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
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
  ComprobacionHumana,
  PanelHoja,
} from "@/components/ui";
import {
  borrarCarrera,
  crearCarrera,
  editarCarrera,
  type EstadoCarrera,
} from "@/server/carreras/acciones";

/**
 * El lápiz junto al nombre de la carrera: cambiarle el nombre o eliminarla
 * (con confirmación, avisando de cuántos semestres se borran con ella).
 */
export function EditarCarrera({
  carrera,
}: {
  carrera: { id: string; nombre: string; semestres: number };
}) {
  const t = useTranslations("Carreras");
  const router = useRouter();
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
      const { ok } = await borrarCarrera(carrera.id);
      if (!ok) return setFallo(true);
      cerrar();
      router.push("/carrera");
    });

  return (
    <>
      <BotonLapiz
        etiqueta={t("editarDe", { nombre: carrera.nombre })}
        onClick={() => setAbierto(true)}
      />
      <PanelHoja
        abierto={abierto}
        alCerrar={cerrar}
        titulo={
          confirmando
            ? t("confirmarTitulo", { nombre: carrera.nombre })
            : t("editar")
        }
      >
        {confirmando ? (
          <div className="flex flex-col gap-4">
            <p className="text-md text-texto-suave">
              {t("confirmarTexto", { semestres: carrera.semestres })}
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
          <FormularioCarrera
            accion={editarCarrera}
            id={carrera.id}
            nombreInicial={carrera.nombre}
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
                {t("eliminarCarrera")}
              </button>
            }
          />
        )}
      </PanelHoja>
    </>
  );
}

/** «Añadir otra carrera»: crea una y la abre en «Mi carrera». */
export function NuevaCarrera() {
  const t = useTranslations("Carreras");
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="inline-flex min-h-11 items-center self-start text-md text-enlace underline-offset-4 hover:underline"
      >
        {t("anadir")}
      </button>
      <PanelHoja abierto={abierto} alCerrar={cerrar} titulo={t("nueva")}>
        <FormularioCarrera
          accion={crearCarrera}
          textoEnviar={t("crear")}
          textoEnviando={t("creando")}
          alGuardar={(id) => {
            cerrar();
            router.push(`/carrera?carrera=${id}`);
          }}
          alCancelar={cerrar}
        />
      </PanelHoja>
    </>
  );
}

function FormularioCarrera({
  accion,
  id,
  nombreInicial,
  textoEnviar,
  textoEnviando,
  alGuardar,
  alCancelar,
  extra,
}: {
  accion: typeof crearCarrera;
  id?: string;
  nombreInicial?: string;
  textoEnviar: string;
  textoEnviando: string;
  alGuardar: (id: string) => void;
  alCancelar: () => void;
  extra?: ReactNode;
}) {
  const t = useTranslations("Carreras");
  const [estado, enviar, enviando] = useActionState<EstadoCarrera, FormData>(
    accion,
    {},
  );
  const idCampo = useId();

  useEffect(() => {
    if (estado.guardadaId) alGuardar(estado.guardadaId);
  }, [estado.guardadaId, alGuardar]);

  return (
    <form action={enviar} className="flex flex-col gap-4" noValidate>
      {id && <input type="hidden" name="id" value={id} />}
      <Campo
        id={`${idCampo}-nombre`}
        name="nombre"
        etiqueta={t("nombre")}
        ayuda={t("nombreAyuda")}
        defaultValue={estado.nombre ?? nombreInicial}
        error={estado.error === "nombre" ? t("errores.nombre") : undefined}
        autoComplete="off"
        maxLength={80}
        required
      />
      <ComprobacionHumana reinicio={estado} />
      {(estado.error === "guardar" || estado.error === "robot") && (
        <p role="alert" className="text-md text-alerta">
          {t(`errores.${estado.error}`)}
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
