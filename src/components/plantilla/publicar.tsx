"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";

import {
  Catalogo,
  type AsignaturaElegida,
} from "@/components/catalogo/ventana";
import { Acciones, Boton, Campo, PanelHoja } from "@/components/ui";
import {
  publicarPlantilla,
  type ResultadoPublicar,
} from "@/server/plantillas/acciones";

/** Quién publica y de qué curso es el semestre. */
export type DatosPublicar = {
  conCuenta: boolean;
  alias: string | null;
  curso: string;
};

/** El grado de la última vez: lo normal es publicar varias del mismo. */
const CLAVE_GRADO = "calcunote:grado-publicar";

function leerGrado(): string | undefined {
  try {
    return localStorage.getItem(CLAVE_GRADO) ?? undefined;
  } catch {
    return undefined; // Sin almacenamiento (navegación privada): se empieza de cero.
  }
}

function recordarGrado(id: string) {
  try {
    localStorage.setItem(CLAVE_GRADO, id);
  } catch {
    // Solo es una comodidad.
  }
}

/** Lo que se publica: una asignatura ya guardada. */
export type Publicable = {
  asignaturaId: string;
  nombre: string;
  codigo: string | null;
  /** Si los pesos llegan al 100 %: si no, no se puede publicar. */
  completa: boolean;
};

/**
 * La ventana de «Publicar» del editor (issue #18): se elige de qué asignatura
 * del catálogo es, se confirma y queda pública, sin notas.
 */
export function VentanaPublicar({
  asignatura,
  datos,
  alCerrar,
}: {
  asignatura: Publicable;
  datos: DatosPublicar;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  const [elegida, setElegida] = useState<AsignaturaElegida>();
  const { conCuenta, alias } = datos;
  const listo = conCuenta && alias !== null && asignatura.completa;

  return (
    <PanelHoja
      abierto
      alCerrar={alCerrar}
      titulo={listo && !elegida ? t("elegir") : t("titulo")}
    >
      {!listo ? (
        <Falta conCuenta={conCuenta} alias={alias} alCerrar={alCerrar} />
      ) : elegida ? (
        <Confirmar
          asignaturaId={asignatura.asignaturaId}
          datos={datos}
          alias={alias}
          elegida={elegida}
          alVolver={() => setElegida(undefined)}
          alCerrar={alCerrar}
        />
      ) : (
        <Catalogo
          conCuenta
          alCerrar={alCerrar}
          gradoInicial={leerGrado()}
          propuesta={{
            nombre: asignatura.nombre,
            codigo: asignatura.codigo ?? "",
          }}
          alElegirAsignatura={(a) => {
            recordarGrado(a.gradoId);
            setElegida(a);
          }}
        />
      )}
    </PanelHoja>
  );
}

/** Lo que hace falta antes de publicar: cuenta, alias o completar los pesos. */
function Falta({
  conCuenta,
  alias,
  alCerrar,
}: {
  conCuenta: boolean;
  alias: string | null;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  const falta = !conCuenta ? "cuenta" : alias === null ? "alias" : "pesos";
  return (
    <div className="flex flex-col gap-3">
      <p className="text-md">
        {falta === "cuenta"
          ? t("sinCuenta")
          : falta === "alias"
            ? t("sinAlias")
            : t("errores.pesos")}
      </p>
      {falta !== "pesos" && (
        <Link
          href="/cuenta"
          className="inline-flex min-h-11 items-center self-start text-md font-semibold text-enlace underline-offset-4 hover:underline"
        >
          {t(falta === "cuenta" ? "entrar" : "elegirAlias")}
        </Link>
      )}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cerrar")}
        </Boton>
      </Acciones>
    </div>
  );
}

function Confirmar({
  asignaturaId,
  datos,
  alias,
  elegida,
  alVolver,
  alCerrar,
}: {
  asignaturaId: string;
  datos: DatosPublicar;
  alias: string;
  elegida: AsignaturaElegida;
  alVolver: () => void;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  const [curso, setCurso] = useState(datos.curso);
  const [resultado, setResultado] = useState<ResultadoPublicar>();
  const [publicando, empezar] = useTransition();
  const error = resultado && !resultado.ok ? resultado.error : undefined;

  if (resultado?.ok)
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-md">
          {t("hecho")}
        </p>
        <VerPlantilla id={resultado.id} />
        <Acciones>
          <Boton variante="secundario" onClick={alCerrar}>
            {t("cerrar")}
          </Boton>
        </Acciones>
      </div>
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () =>
          setResultado(
            await publicarPlantilla({
              asignaturaId,
              catalogoId: elegida.id,
              curso,
            }).catch((): ResultadoPublicar => ({
              ok: false,
              error: "guardar",
            })),
          ),
        );
      }}
    >
      <div>
        <p className="text-lg font-bold break-words">{elegida.nombre}</p>
        <p className="text-sm text-texto-suave">
          {elegida.grado}, {elegida.universidad}
        </p>
        <button
          type="button"
          onClick={alVolver}
          className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
        >
          {t("otra")}
        </button>
      </div>
      <Campo
        id="publicar-curso"
        etiqueta={t("curso")}
        ayuda={t("cursoAyuda")}
        error={error === "curso" ? t("errores.curso") : undefined}
        value={curso}
        onChange={(e) => {
          setCurso(e.target.value);
          setResultado(undefined);
        }}
        maxLength={20}
        autoComplete="off"
      />
      <p className="text-md">{t("que", { alias })}</p>
      {error && error !== "curso" && (
        <div role="alert">
          <p className="text-md text-alerta">
            {error === "cuenta"
              ? t("sinCuenta")
              : error === "alias"
                ? t("sinAlias")
                : t(`errores.${error}`)}
          </p>
          {resultado && !resultado.ok && resultado.error === "existe" && (
            <VerPlantilla id={resultado.id} />
          )}
        </div>
      )}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" variante="publicar" disabled={publicando}>
          {publicando ? t("publicando") : t("publicar")}
        </Boton>
      </Acciones>
    </form>
  );
}

function VerPlantilla({ id }: { id: string }) {
  const t = useTranslations("Publicar");
  return (
    <Link
      href={`/plantillas/${id}`}
      className="inline-flex min-h-11 items-center self-start text-md font-semibold text-enlace underline-offset-4 hover:underline"
    >
      {t("ver")}
    </Link>
  );
}
