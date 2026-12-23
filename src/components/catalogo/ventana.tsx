"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Boton, Campo, PanelHoja } from "@/components/ui";
import type { ContenidoCatalogo } from "@/server/catalogo/consultas";

import { Anadir, type Destino } from "./anadir";
import { ListaCatalogo, SinVerificar } from "./lista";

/** Lo que se espera desde la última tecla antes de buscar. */
const ESPERA_MS = 200;

type Nivel = { tipo: "universidad" | "grado"; id: string };

/** Una asignatura del catálogo elegida, con dónde está. */
export type AsignaturaElegida = {
  id: string;
  nombre: string;
  gradoId: string;
  grado: string;
  universidad: string;
};

/** El botón que abre el catálogo en una ventana (issue #16). */
export function AbrirCatalogo({
  conCuenta,
}: {
  /** Con cuenta real se puede añadir lo que falte (issue #17). */
  conCuenta: boolean;
}) {
  const t = useTranslations("Catalogo");
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <>
      <Boton onClick={() => setAbierto(true)}>{t("abrirBuscador")}</Boton>
      <PanelHoja abierto={abierto} alCerrar={cerrar} titulo={t("titulo")}>
        <Catalogo conCuenta={conCuenta} alCerrar={cerrar} />
      </PanelHoja>
    </>
  );
}

/**
 * El catálogo dentro de una ventana: se busca mientras se escribe y se entra
 * en universidades y grados sin salir de ella. Solo se desplaza la lista; el
 * buscador y el botón de cerrar están siempre a la vista.
 */
export function Catalogo({
  conCuenta,
  alCerrar,
  gradoInicial,
  propuesta,
  alElegirAsignatura,
}: {
  conCuenta: boolean;
  alCerrar: () => void;
  /** Empieza dentro de este grado (p. ej. el de la última vez). */
  gradoInicial?: string;
  /** Con qué empieza el formulario de una asignatura nueva. */
  propuesta?: { nombre: string; codigo: string };
  /** Para elegir una asignatura (issue #18), y no solo mirar el catálogo. */
  alElegirAsignatura?: (asignatura: AsignaturaElegida) => void;
}) {
  const t = useTranslations("Catalogo");
  const [texto, setTexto] = useState("");
  // Por dónde se ha entrado, para poder volver: vacío, la búsqueda.
  const [camino, setCamino] = useState<Nivel[]>(
    gradoInicial ? [{ tipo: "grado", id: gradoInicial }] : [],
  );
  // El formulario para añadir algo aquí mismo, en lugar de la lista.
  const [anadiendo, setAnadiendo] = useState(false);
  const [aviso, setAviso] = useState("");
  const [intento, setIntento] = useState(0);
  const [cargado, setCargado] = useState<{
    ruta: string;
    contenido: ContenidoCatalogo | null;
  }>();
  const zona = useRef<HTMLDivElement>(null);

  const contenido = cargado?.contenido;
  const nivel = camino.at(-1);
  const ruta = `/api/catalogo?${new URLSearchParams(
    nivel ? { [nivel.tipo]: nivel.id } : { q: texto.trim() },
  )}`;
  const esperar = !nivel && texto.trim() !== "";

  useEffect(() => {
    // Al seguir escribiendo se cancela lo anterior: una respuesta lenta nunca
    // tapa a otra más reciente.
    const control = new AbortController();
    const temporizador = setTimeout(
      async () => {
        let contenido: ContenidoCatalogo | null = null;
        try {
          const respuesta = await fetch(ruta, { signal: control.signal });
          if (respuesta.ok) contenido = await respuesta.json();
        } catch {
          // Sin conexión: se avisa y se puede reintentar.
        }
        if (control.signal.aborted) return;
        setCargado({ ruta, contenido });
        zona.current?.scrollTo({ top: 0 });
      },
      esperar ? ESPERA_MS : 0,
    );
    return () => {
      clearTimeout(temporizador);
      control.abort();
    };
  }, [ruta, esperar, intento]);

  /** El botón pulsado desaparece: el foco pasa a la lista, no se pierde. */
  function irA(nuevo: Nivel[]) {
    setAnadiendo(false);
    setAviso("");
    setCamino(nuevo);
    zona.current?.focus();
  }

  const destino: Destino = !nivel
    ? { tipo: "universidad" }
    : nivel.tipo === "universidad"
      ? { tipo: "grado", universidad: nivel.id }
      : { tipo: "asignatura", grado: nivel.id };

  /** Tras elegir o crear una: se entra en ella. En una asignatura no hay dónde. */
  function alTenerla(id: string, nombre: string) {
    if (destino.tipo !== "asignatura")
      return irA([...camino, { tipo: destino.tipo, id }]);
    if (alElegirAsignatura && contenido?.tipo === "grado")
      return alElegirAsignatura({
        id,
        nombre,
        gradoId: contenido.id,
        grado: contenido.nombre,
        universidad: contenido.universidad.nombre,
      });
    irA(camino);
  }

  return (
    <div className="flex h-[min(40rem,calc(100dvh-8rem))] flex-col gap-4">
      {!anadiendo && (
        <Campo
          id="buscar-en-catalogo"
          type="search"
          etiqueta={t("buscar")}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setCamino([]);
            setAviso("");
          }}
          maxLength={200}
          autoComplete="off"
          autoFocus={camino.length === 0}
        />
      )}
      <div
        ref={zona}
        role="region"
        aria-label={t("resultados")}
        aria-busy={cargado?.ruta !== ruta}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 outline-none"
      >
        {(nivel || anadiendo) && (
          <button
            type="button"
            onClick={() => irA(anadiendo ? camino : camino.slice(0, -1))}
            className="mb-1 inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
          >
            {t("atras")}
          </button>
        )}
        {anadiendo && (
          <Anadir
            destino={destino}
            nombreInicial={
              destino.tipo === "asignatura"
                ? (propuesta?.nombre ?? "")
                : nivel
                  ? ""
                  : texto.trim()
            }
            codigoInicial={propuesta?.codigo}
            conCuenta={conCuenta}
            alElegir={alTenerla}
            alCrear={(id, nombre) => {
              alTenerla(id, nombre);
              setIntento((n) => n + 1);
              setAviso(t("anadir.hecho"));
            }}
          />
        )}
        {!anadiendo && cargado && !contenido && (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-md text-alerta">
              {t("error")}
            </p>
            <Boton
              variante="secundario"
              onClick={() => setIntento((n) => n + 1)}
            >
              {t("reintentar")}
            </Boton>
          </div>
        )}
        {!anadiendo && contenido && (
          <Contenido
            contenido={contenido}
            alEntrar={(n) => irA([...camino, n])}
            alElegirAsignatura={alElegirAsignatura && alTenerla}
          />
        )}
      </div>
      <p role="status" className="sr-only">
        {aviso ||
          (!anadiendo &&
            contenido?.tipo === "busqueda" &&
            t("encontrados", {
              universidades: contenido.universidades.length,
              grados: contenido.grados.length,
            }))}
      </p>
      <div className="flex gap-3 sm:justify-end">
        {!anadiendo && (
          <Boton
            onClick={() => {
              setAviso("");
              setAnadiendo(true);
            }}
            className="min-w-0 flex-1 sm:flex-none"
          >
            {t(`anadir.${destino.tipo}`)}
          </Boton>
        )}
        <Boton
          variante="secundario"
          onClick={alCerrar}
          className={anadiendo ? "flex-1 sm:flex-none" : undefined}
        >
          {t("cerrar")}
        </Boton>
      </div>
    </div>
  );
}

function Contenido({
  contenido,
  alEntrar,
  alElegirAsignatura,
}: {
  contenido: ContenidoCatalogo;
  alEntrar: (nivel: Nivel) => void;
  alElegirAsignatura?: (id: string, nombre: string) => void;
}) {
  const t = useTranslations("Catalogo");
  const aUniversidad = (id: string) => alEntrar({ tipo: "universidad", id });
  const aGrado = (id: string) => alEntrar({ tipo: "grado", id });

  if (contenido.tipo === "universidad")
    return (
      <>
        <h3 className="mb-3 text-lg font-bold break-words">
          {contenido.nombre}
          {contenido.sinVerificar && <SinVerificar />}
        </h3>
        {contenido.grados.length > 0 ? (
          <ListaCatalogo entradas={contenido.grados} alElegir={aGrado} />
        ) : (
          <p className="text-md text-texto-suave">{t("sinGrados")}</p>
        )}
      </>
    );

  if (contenido.tipo === "grado")
    return (
      <>
        <h3 className="text-lg font-bold break-words">
          {contenido.nombre}
          {contenido.sinVerificar && <SinVerificar />}
        </h3>
        <p className="mb-3 text-sm text-texto-suave">
          {contenido.universidad.nombre}
        </p>
        {contenido.asignaturas.length > 0 ? (
          <ListaCatalogo
            entradas={contenido.asignaturas}
            alElegir={alElegirAsignatura}
          />
        ) : (
          <p className="text-md text-texto-suave">{t("sinAsignaturas")}</p>
        )}
      </>
    );

  const { universidades, grados, maximoGrados } = contenido;
  if (universidades.length === 0 && grados.length === 0)
    return (
      <p className="text-md break-words text-texto-suave">
        {t("sinResultados", { texto: contenido.texto })}
      </p>
    );
  return (
    <div className="flex flex-col gap-6">
      {universidades.length > 0 && (
        <section>
          <h3 className="mb-2 text-md font-bold">{t("universidades")}</h3>
          <ListaCatalogo entradas={universidades} alElegir={aUniversidad} />
        </section>
      )}
      {grados.length > 0 && (
        <section>
          <h3 className="mb-2 text-md font-bold">{t("grados")}</h3>
          <ListaCatalogo entradas={grados} alElegir={aGrado} />
          {grados.length === maximoGrados && (
            <p className="mt-4 text-md text-texto-suave">
              {t("hayMas", { maximo: maximoGrados })}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
