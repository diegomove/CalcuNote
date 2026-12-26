"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";

import { medir } from "@/analitica/medir";
import { ListaCatalogo } from "@/components/catalogo/lista";
import {
  Catalogo,
  type AsignaturaElegida,
} from "@/components/catalogo/ventana";
import { Acciones, Boton, Campo, PanelHoja } from "@/components/ui";
import {
  publicarPlantilla,
  publicarVersion,
  type ResultadoPublicar,
} from "@/server/plantillas/acciones";
import type { MiPlantilla } from "@/server/plantillas/consultas";
import {
  proponerCambios,
  type ResultadoProponer,
} from "@/server/propuestas/acciones";
import type { Proponible } from "@/server/propuestas/consultas";

/** Quién publica y de qué curso es el semestre. */
export type DatosPublicar = {
  conCuenta: boolean;
  alias: string | null;
  curso: string;
  /** Las que ya ha publicado: de ellas se pueden sacar versiones (issue #20). */
  plantillas: MiPlantilla[];
  /** Las copias de plantillas de otros: se les pueden proponer cambios (issue #67). */
  proponibles: Proponible[];
};

/** Una plantilla propia de la que publicar la versión siguiente. */
type Actualizable = Pick<
  MiPlantilla,
  "id" | "asignatura" | "grado" | "universidad" | "curso" | "version"
>;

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
  const tp = useTranslations("Propuestas");
  const { conCuenta, alias } = datos;
  // Las que salieron de esta asignatura, tal como estaban al abrir.
  const [suyas] = useState(() =>
    datos.plantillas.filter(
      (p) => p.origen?.asignaturaId === asignatura.asignaturaId,
    ),
  );
  // Con una, se propone su versión siguiente; con varias, se elige cuál.
  const [actualizar, setActualizar] = useState<Actualizable | undefined>(
    suyas.length === 1 ? suyas[0] : undefined,
  );
  const [otra, setOtra] = useState(suyas.length === 0);
  const [elegida, setElegida] = useState<AsignaturaElegida>();
  const listo = conCuenta && alias !== null && asignatura.completa;
  // Una copia de la plantilla de otra persona: antes que publicar otra, se
  // ofrece proponerle los cambios.
  const [autor] = useState(
    () =>
      suyas.length === 0 &&
      datos.proponibles.find((c) => c.asignaturaId === asignatura.asignaturaId)
        ?.alias,
  );
  const [camino, setCamino] = useState<"proponer" | "publicar">();
  const proponer = listo && autor && camino !== "publicar";

  return (
    <PanelHoja
      abierto
      alCerrar={alCerrar}
      titulo={
        proponer
          ? tp(camino ? "proponer" : "elegirCamino")
          : !listo || elegida
            ? t("titulo")
            : actualizar
              ? t("tituloVersion")
              : otra
                ? t("elegir")
                : t("elegirSuya")
      }
    >
      {!listo ? (
        <Falta conCuenta={conCuenta} alias={alias} alCerrar={alCerrar} />
      ) : proponer && camino ? (
        <Proponer
          asignaturaId={asignatura.asignaturaId}
          autor={autor}
          alCerrar={alCerrar}
        />
      ) : proponer ? (
        <div className="flex flex-col gap-3">
          <Boton variante="publicar" onClick={() => setCamino("proponer")}>
            {tp("proponerA", { alias: autor })}
          </Boton>
          <Boton variante="secundario" onClick={() => setCamino("publicar")}>
            {tp("publicarMia")}
          </Boton>
        </div>
      ) : actualizar ? (
        <ConfirmarVersion
          asignaturaId={asignatura.asignaturaId}
          plantilla={actualizar}
          alPublicarOtra={() => {
            setActualizar(undefined);
            setElegida(undefined);
            setOtra(true);
          }}
          alCerrar={alCerrar}
        />
      ) : !otra ? (
        <div className="flex flex-col gap-4">
          <ListaCatalogo
            entradas={suyas.map((p) => ({
              id: p.id,
              nombre: p.asignatura,
              detalle: detalleDe(p, t("version", { version: p.version })),
            }))}
            alElegir={(id) => setActualizar(suyas.find((p) => p.id === id))}
          />
          <Acciones>
            <Boton variante="secundario" onClick={alCerrar}>
              {t("cancelar")}
            </Boton>
            <Boton variante="secundario" onClick={() => setOtra(true)}>
              {t("publicarOtra")}
            </Boton>
          </Acciones>
        </div>
      ) : elegida ? (
        <Confirmar
          asignaturaId={asignatura.asignaturaId}
          datos={datos}
          alias={alias}
          elegida={elegida}
          alVolver={() => setElegida(undefined)}
          alExistir={(id, version, curso) =>
            setActualizar({
              id,
              version,
              curso: curso.trim() || null,
              asignatura: elegida.nombre,
              grado: elegida.grado,
              universidad: elegida.universidad,
            })
          }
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

/** Proponer los cambios de una copia al autor de su plantilla (issue #67). */
function Proponer({
  asignaturaId,
  autor,
  alCerrar,
}: {
  asignaturaId: string;
  autor: string;
  alCerrar: () => void;
}) {
  const t = useTranslations("Propuestas");
  const [mensaje, setMensaje] = useState("");
  const [resultado, setResultado] = useState<ResultadoProponer>();
  const [enviando, empezar] = useTransition();

  if (resultado?.ok)
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="text-md">
          {t("enviada", { alias: autor })}
        </p>
        <Link
          href={`/propuestas/${resultado.id}`}
          className="inline-flex min-h-11 items-center self-start text-md font-semibold text-enlace underline-offset-4 hover:underline"
        >
          {t("ver")}
        </Link>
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
            await proponerCambios({ asignaturaId, mensaje }).catch(
              (): ResultadoProponer => ({ ok: false, error: "guardar" }),
            ),
          ),
        );
      }}
    >
      <p className="text-md">{t("que", { alias: autor })}</p>
      <Campo
        id="propuesta-mensaje"
        etiqueta={t("mensaje")}
        ayuda={t("mensajeAyuda")}
        value={mensaje}
        onChange={(e) => setMensaje(e.target.value)}
        maxLength={300}
        autoComplete="off"
      />
      {resultado && (
        <p role="alert" className="text-md text-alerta">
          {t(`errores.${resultado.error}`)}
        </p>
      )}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" variante="publicar" disabled={enviando}>
          {enviando ? t("enviando") : t("proponer")}
        </Boton>
      </Acciones>
    </form>
  );
}

/** Lo que ha pasado al actualizar una plantilla desde «Mis plantillas». */
export function VentanaActualizada({
  resultado,
  alCerrar,
}: {
  resultado: ResultadoPublicar;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  return (
    <PanelHoja
      abierto
      alCerrar={alCerrar}
      titulo={t(resultado.ok ? "tituloActualizada" : "tituloSinActualizar")}
    >
      {resultado.ok ? (
        <Hecho
          id={resultado.id}
          version={resultado.version}
          alCerrar={alCerrar}
        />
      ) : (
        <div className="flex flex-col gap-3">
          <Fallo resultado={resultado} />
          <Acciones>
            <Boton variante="secundario" onClick={alCerrar}>
              {t("cerrar")}
            </Boton>
          </Acciones>
        </div>
      )}
    </PanelHoja>
  );
}

/** De dónde es una plantilla y, debajo, su curso y su versión. */
function detalleDe(p: Actualizable, version: string) {
  return (
    <>
      {p.grado}, {p.universidad}
      <br />
      {[p.curso, version].filter(Boolean).join(" · ")}
    </>
  );
}

/** Publicar la versión siguiente de una plantilla propia (issue #20). */
function ConfirmarVersion({
  asignaturaId,
  plantilla: p,
  alPublicarOtra,
  alCerrar,
}: {
  asignaturaId: string;
  plantilla: Actualizable;
  alPublicarOtra: () => void;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  const [resultado, setResultado] = useState<ResultadoPublicar>();
  const [publicando, empezar] = useTransition();
  const siguiente = p.version + 1;

  if (resultado?.ok)
    return (
      <Hecho
        id={resultado.id}
        version={resultado.version}
        alCerrar={alCerrar}
      />
    );
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-bold break-words">{p.asignatura}</p>
        <p className="text-sm text-texto-suave">
          {detalleDe(p, t("version", { version: p.version }))}
        </p>
        <button
          type="button"
          onClick={alPublicarOtra}
          className="inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
        >
          {t("publicarOtra")}
        </button>
      </div>
      <p className="text-md">{t("queVersion", { version: siguiente })}</p>
      {resultado && <Fallo resultado={resultado} />}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cancelar")}
        </Boton>
        <Boton
          variante="publicar"
          disabled={publicando}
          onClick={() =>
            empezar(async () =>
              setResultado(
                await publicarVersion(p.id, asignaturaId).catch(
                  (): ResultadoPublicar => ({ ok: false, error: "guardar" }),
                ),
              ),
            )
          }
        >
          {publicando
            ? t("publicando")
            : t("publicarVersion", { version: siguiente })}
        </Boton>
      </Acciones>
    </div>
  );
}

function Hecho({
  id,
  version,
  alCerrar,
}: {
  id: string;
  version: number;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className="text-md">
        {version === 1 ? t("hecho") : t("hechoVersion", { version })}
      </p>
      <Link
        href={`/plantillas/${id}`}
        className="inline-flex min-h-11 items-center self-start text-md font-semibold text-enlace underline-offset-4 hover:underline"
      >
        {t("ver")}
      </Link>
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cerrar")}
        </Boton>
      </Acciones>
    </div>
  );
}

/** Por qué no se ha publicado. El del curso va en su campo. */
function Fallo({ resultado }: { resultado: ResultadoPublicar }) {
  const t = useTranslations("Publicar");
  if (
    resultado.ok ||
    resultado.error === "curso" ||
    resultado.error === "existe"
  )
    return null;
  return (
    <p role="alert" className="text-md text-alerta">
      {resultado.error === "cuenta"
        ? t("sinCuenta")
        : resultado.error === "alias"
          ? t("sinAlias")
          : t(`errores.${resultado.error}`)}
    </p>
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
  alExistir,
  alCerrar,
}: {
  asignaturaId: string;
  datos: DatosPublicar;
  alias: string;
  elegida: AsignaturaElegida;
  alVolver: () => void;
  /** Ya la publicó para ese curso: se pasa a su versión siguiente. */
  alExistir: (id: string, version: number, curso: string) => void;
  alCerrar: () => void;
}) {
  const t = useTranslations("Publicar");
  const [curso, setCurso] = useState(datos.curso);
  const [resultado, setResultado] = useState<ResultadoPublicar>();
  const [publicando, empezar] = useTransition();
  const error = resultado && !resultado.ok ? resultado.error : undefined;

  if (resultado?.ok)
    return (
      <Hecho
        id={resultado.id}
        version={resultado.version}
        alCerrar={alCerrar}
      />
    );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        empezar(async () => {
          const r = await publicarPlantilla({
            asignaturaId,
            catalogoId: elegida.id,
            curso,
          }).catch((): ResultadoPublicar => ({ ok: false, error: "guardar" }));
          if (r.ok) medir({ nombre: "plantilla_publicada" });
          if (!r.ok && r.error === "existe") alExistir(r.id, r.version, curso);
          else setResultado(r);
        });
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
      {resultado && <Fallo resultado={resultado} />}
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
