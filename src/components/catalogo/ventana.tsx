"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Boton, Campo, PanelHoja } from "@/components/ui";
import type { ContenidoCatalogo } from "@/server/catalogo/consultas";

import { ListaCatalogo } from "./lista";

/** Lo que se espera desde la última tecla antes de buscar. */
const ESPERA_MS = 200;

type Nivel = { tipo: "universidad" | "grado"; id: string };

/** El botón que abre el catálogo en una ventana (issue #16). */
export function AbrirCatalogo() {
  const t = useTranslations("Catalogo");
  const [abierto, setAbierto] = useState(false);
  const cerrar = () => setAbierto(false);
  return (
    <>
      <Boton onClick={() => setAbierto(true)}>{t("abrirBuscador")}</Boton>
      <PanelHoja abierto={abierto} alCerrar={cerrar} titulo={t("titulo")}>
        <Catalogo alCerrar={cerrar} />
      </PanelHoja>
    </>
  );
}

/**
 * El catálogo dentro de una ventana: se busca mientras se escribe y se entra
 * en universidades y grados sin salir de ella. Solo se desplaza la lista; el
 * buscador y el botón de cerrar están siempre a la vista.
 */
function Catalogo({ alCerrar }: { alCerrar: () => void }) {
  const t = useTranslations("Catalogo");
  const [texto, setTexto] = useState("");
  // Por dónde se ha entrado, para poder volver: vacío, la búsqueda.
  const [camino, setCamino] = useState<Nivel[]>([]);
  const [intento, setIntento] = useState(0);
  const [cargado, setCargado] = useState<{
    ruta: string;
    contenido: ContenidoCatalogo | null;
  }>();
  const zona = useRef<HTMLDivElement>(null);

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
    setCamino(nuevo);
    zona.current?.focus();
  }

  const contenido = cargado?.contenido;
  return (
    <div className="flex h-[min(40rem,calc(100dvh-8rem))] flex-col gap-4">
      <Campo
        id="buscar-en-catalogo"
        type="search"
        etiqueta={t("buscar")}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value);
          setCamino([]);
        }}
        maxLength={200}
        autoComplete="off"
        autoFocus
      />
      <div
        ref={zona}
        role="region"
        aria-label={t("resultados")}
        aria-busy={cargado?.ruta !== ruta}
        tabIndex={-1}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-2 outline-none"
      >
        {nivel && (
          <button
            type="button"
            onClick={() => irA(camino.slice(0, -1))}
            className="mb-1 inline-flex min-h-11 items-center text-md text-enlace underline-offset-4 hover:underline"
          >
            {t("atras")}
          </button>
        )}
        {cargado && !contenido && (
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
        {contenido && (
          <Contenido
            contenido={contenido}
            alEntrar={(n) => irA([...camino, n])}
          />
        )}
      </div>
      <p role="status" className="sr-only">
        {contenido?.tipo === "busqueda" &&
          t("encontrados", {
            universidades: contenido.universidades.length,
            grados: contenido.grados.length,
          })}
      </p>
      <Boton variante="secundario" onClick={alCerrar} className="sm:self-end">
        {t("cerrar")}
      </Boton>
    </div>
  );
}

function Contenido({
  contenido,
  alEntrar,
}: {
  contenido: ContenidoCatalogo;
  alEntrar: (nivel: Nivel) => void;
}) {
  const t = useTranslations("Catalogo");
  const aUniversidad = (id: string) => alEntrar({ tipo: "universidad", id });
  const aGrado = (id: string) => alEntrar({ tipo: "grado", id });

  if (contenido.tipo === "universidad")
    return (
      <>
        <h3 className="mb-3 text-lg font-bold break-words">
          {contenido.nombre}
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
        <h3 className="text-lg font-bold break-words">{contenido.nombre}</h3>
        <p className="mb-3 text-sm text-texto-suave">{contenido.universidad}</p>
        {contenido.asignaturas.length > 0 ? (
          <ListaCatalogo entradas={contenido.asignaturas} />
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
