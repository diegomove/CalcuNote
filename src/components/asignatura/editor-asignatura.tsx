"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { medir } from "@/analitica/medir";
import {
  VentanaActualizada,
  VentanaPublicar,
  type DatosPublicar,
  type Publicable,
} from "@/components/plantilla/publicar";
import { Boton, Campo, unir } from "@/components/ui";
import {
  calcularAsignatura,
  type Asignatura,
  type Escala,
  escalasPredefinidas,
  firmaEstructura,
} from "@/domain";
import {
  borrarAsignatura,
  guardarAsignatura,
} from "@/server/asignaturas/acciones";
import {
  publicarVersion,
  type ResultadoPublicar,
} from "@/server/plantillas/acciones";

import {
  aAsignatura,
  anadirBloque,
  anadirElemento,
  borradorDesde,
  borradorVacio,
  cambiar,
  quitar,
  type Borrador,
  type CodigoError,
  type ErroresBorrador,
  type FilaBorrador,
} from "./borrador";
import {
  anadirCondicion,
  anadirForma,
  cambiarCondicion,
  cambiarForma,
  cambiarModo,
  cambiarPeso,
  moverForma,
  quitarCondicion,
  quitarForma,
} from "./formas";
import { repartir, sumaDelNivel } from "./pesos";
import {
  anadirBonus,
  anadirCondicionBonus,
  cambiarBonus,
  cambiarCondicionBonus,
  quitarBonus,
  quitarCondicionBonus,
} from "./bonus-borrador";
import { EditorBonus } from "./bonus-editor";
import {
  cambiarAjuste,
  cambiarCampoEscala,
  cambiarEscala,
  leerEscala,
} from "./ajustes-borrador";
import { AjustesAvanzados, ConfirmarEscala } from "./ajustes-editor";
import {
  AccionesForma,
  CabeceraForma,
  ID_PANEL,
  idPestana,
  PestanasFormas,
  tieneErrores,
} from "./formas-editor";

export type AsignaturaEditable = {
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
  /** La versión leída: si al guardar ya es otra, puede haber conflicto. */
  version?: number;
};

const PARAMETRO = "editar";
const nuevoId = () => crypto.randomUUID();

// Si el editor se abrió desde la propia app, cerrar es volver atrás en el
// historial (así el botón "atrás" del móvil también lo cierra). Si se llegó
// con el enlace ya abierto, cerrar solo quita el parámetro.
let abiertoDesdeLaApp = false;

/** Abre el editor: "nueva" o el id de una asignatura. */
export function useAbrirEditor() {
  return (valor: string) => {
    abiertoDesdeLaApp = true;
    // Sin pasar por el servidor: los datos ya están en la página, y así se
    // abre al momento aunque la red falle.
    window.history.pushState(null, "", `?${PARAMETRO}=${valor}`);
  };
}

/**
 * Ventana emergente para crear o editar la estructura de una asignatura
 * (nombre, código, bloques, elementos, pesos y mínimos). Se abre según el
 * parámetro ?editar= de la dirección. Usa <dialog> nativo: atrapa el foco,
 * se cierra con Esc y deja el resto de la página inerte.
 */
export function EditorAsignatura({
  semestreId,
  asignaturas,
  publicar,
}: {
  semestreId: string;
  asignaturas: AsignaturaEditable[];
  /** Quién publica y de qué curso (issue #18). */
  publicar: DatosPublicar;
}) {
  const parametros = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();
  const dialogo = useRef<HTMLDialogElement>(null);

  const valor = parametros.get(PARAMETRO);
  const original = asignaturas.find((a) => a.id === valor);
  const abierto = valor === "nueva" || original != null;
  // Con «asignatura creada», dice cuántas se dejan a medias (issue #22).
  useEffect(() => {
    if (valor === "nueva") medir({ nombre: "editor_abierto" });
  }, [valor]);
  // Se llega desde «Actualizar», en Mis plantillas (issue #20).
  const plantilla = publicar.plantillas.find(
    (p) =>
      p.id === parametros.get("plantilla") &&
      p.origen?.asignaturaId === original?.id,
  );

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  const cerrar = () => {
    if (plantilla) {
      router.replace("/cuenta"); // De donde se venía.
    } else if (abiertoDesdeLaApp) {
      abiertoDesdeLaApp = false;
      router.back();
    } else {
      router.replace(ruta, { scroll: false });
    }
  };

  return (
    <dialog
      ref={dialogo}
      aria-labelledby="editor-titulo"
      onCancel={(e) => {
        // React también avisa aquí del Esc de una ventana abierta encima.
        if (e.target !== e.currentTarget) return;
        e.preventDefault(); // Esc: se cierra cambiando la dirección.
        cerrar();
      }}
      className={unir(
        // Móvil: pantalla completa. Escritorio: panel centrado.
        "m-0 h-dvh max-h-none w-full max-w-none bg-panel p-0 text-texto backdrop:bg-velo",
        "sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:max-w-2xl sm:rounded-panel sm:border sm:border-linea",
        "open:flex open:flex-col",
        "transition-[opacity,translate] duration-(--duracion-media) ease-salida starting:open:translate-y-4 starting:open:opacity-0",
      )}
    >
      {abierto && (
        <Formulario
          // Una clave por asignatura: al abrir otra, el borrador empieza de cero.
          key={valor}
          semestreId={semestreId}
          original={original}
          publicar={publicar}
          plantillaId={plantilla?.id}
          alTerminar={cerrar}
        />
      )}
    </dialog>
  );
}

function Formulario({
  semestreId,
  original,
  publicar,
  plantillaId,
  alTerminar,
}: {
  semestreId: string;
  original: AsignaturaEditable | undefined;
  publicar: DatosPublicar;
  /** Actualizando esta plantilla: guardar es publicar su versión siguiente. */
  plantillaId: string | undefined;
  alTerminar: () => void;
}) {
  const t = useTranslations("Editor");
  const [borrador, setBorrador] = useState<Borrador>(() =>
    original
      ? borradorDesde(original.nombre, original.codigo, original.asignatura)
      : borradorVacio(nuevoId),
  );
  const [errores, setErrores] = useState<ErroresBorrador>({});
  /** Al tocar un campo se borra su error: no tiene sentido seguir en rojo. */
  const limpiar = (...claves: string[]) =>
    setErrores((e) => {
      const quedan = { ...e };
      for (const clave of [...claves, "general", "componentes"])
        delete quedan[clave];
      return quedan;
    });
  const [guardando, empezar] = useTransition();
  // La estructura se cambió en otro sitio mientras se editaba aquí: lo
  // escrito se queda en el editor hasta que se elija (issue #10).
  const [enConflicto, setEnConflicto] = useState<Guardable | null>(null);
  // «Publicar» guarda antes: se publica justo lo que se ve en el editor.
  const [alGuardar, setAlGuardar] = useState<
    "cerrar" | "publicar" | "actualizar"
  >("cerrar");
  const [publicando, setPublicando] = useState<Publicable | null>(null);
  const [actualizada, setActualizada] = useState<ResultadoPublicar | null>(
    null,
  );
  const router = useRouter();
  // Eliminar: la confirmación sale en el pie, en lugar de los botones.
  const [eliminando, setEliminando] = useState(false);
  const [falloAlBorrar, setFalloAlBorrar] = useState(false);
  const [borrando, empezarBorrado] = useTransition();
  // Mínimos: ocultos salvo que ya se usen.
  const [avanzadas, setAvanzadas] = useState(
    () =>
      tieneMinimos(borrador.componentes) ||
      borrador.bonus !== undefined ||
      borrador.ajustes.objetivo !== "" ||
      borrador.ajustes.tope !== "" ||
      borrador.ajustes.escala.clave !== "espana",
  );
  // Forma de evaluar cuya pestaña está abierta (si no existe, la primera).
  const [formaActiva, setFormaActiva] = useState<string>();
  const { formas } = borrador;
  const activa =
    formas?.lista.find((f) => f.id === formaActiva) ?? formas?.lista[0];
  const cuerpo = useRef<HTMLDivElement>(null);
  const escalaDeAntes =
    original?.asignatura.escala ?? escalasPredefinidas.espana;
  // La escala escrita en las opciones avanzadas; mientras no sea válida, la
  // de antes (para los mensajes y los ejemplos).
  const escala = leerEscala(borrador.ajustes.escala) ?? escalaDeAntes;
  // Cambio de escala con notas puestas: se confirma antes de guardar.
  const [confirmando, setConfirmando] = useState<{
    r: Guardable;
    de: Escala;
  } | null>(null);

  // Tras un intento fallido, el foco va al primer campo con error.
  const [intentos, setIntentos] = useState(0);
  useEffect(() => {
    if (intentos === 0) return;
    cuerpo.current
      ?.closest("dialog")
      ?.querySelector<HTMLElement>("[aria-invalid=true]")
      ?.focus();
  }, [intentos]);

  const mensaje = (codigo: CodigoError | undefined, campo?: string) => {
    if (!codigo) return undefined;
    if (codigo === "fueraDeEscala")
      return t("errores.fueraDeEscala", { min: escala.min, max: escala.max });
    if (codigo === "numero" && campo === "peso") return t("errores.peso");
    return t(`errores.${codigo}`);
  };

  const guardar = (despues: typeof alGuardar) => {
    setAlGuardar(despues);
    const r = aAsignatura(borrador, escalaDeAntes, original?.asignatura);
    if (!r.ok) {
      setErrores(r.errores);
      // Un campo con error tiene que verse para poder corregirlo: se
      // despliegan los mínimos y, si la abierta no tiene errores, se abre la
      // primera pestaña que los tenga.
      if (
        Object.keys(r.errores).some(
          (k) =>
            k.endsWith(".minimo") ||
            k.startsWith("bonus.") ||
            k.startsWith("escala.") ||
            k === "objetivo" ||
            k === "tope",
        )
      )
        setAvanzadas(true);
      if (!activa || !tieneErrores(activa, r.errores)) {
        const conError = formas?.lista.find((f) => tieneErrores(f, r.errores));
        if (conError) setFormaActiva(conError.id);
      }
      setIntentos((n) => n + 1);
      return;
    }
    setErrores({});
    enviar(r, despues);
  };

  // El servidor pide confirmar un cambio de escala si hay notas: él sabe
  // cuáles hay de verdad (el editor puede tener una copia vieja).
  const enviar = (
    r: Guardable,
    despues: typeof alGuardar,
    { confirmarEscala = false, forzar = false } = {},
  ) => {
    empezar(async () => {
      const resultado = await guardarAsignatura({
        semestreId,
        asignaturaId: original?.id,
        nombre: r.nombre,
        codigo: r.codigo,
        estructura: r.asignatura,
        confirmarEscala,
        // Bloqueo optimista (issue #10): lo que se abrió, para saber si la
        // estructura ha cambiado en otro sitio desde entonces.
        ...(original && {
          version: original.version,
          firma: firmaEstructura(
            original.nombre,
            original.codigo,
            original.asignatura,
          ),
        }),
        forzar,
      });
      if (resultado.ok) {
        if (!original)
          medir({ nombre: "asignatura_creada", datos: { origen: "cero" } });
        if (despues === "cerrar") alTerminar();
        else if (despues === "actualizar" && plantillaId)
          setActualizada(
            await publicarVersion(plantillaId, resultado.id).catch(
              () => ({ ok: false, error: "guardar" }) as const,
            ),
          );
        else
          setPublicando({
            asignaturaId: resultado.id,
            nombre: r.nombre,
            codigo: r.codigo,
            completa: calcularAsignatura(r.asignatura).valida,
          });
      } else if (resultado.confirmarEscala)
        setConfirmando({ r, de: resultado.confirmarEscala.de });
      else if (resultado.conflicto) setEnConflicto(r);
      else setErrores({ general: "guardar" });
    });
  };

  // Con formas, el peso de cada fila es el de la pestaña abierta: la fila lo
  // ve como suyo, con su error.
  const claveDePeso = (filaId: string) =>
    activa ? `forma.${activa.id}.${filaId}` : `${filaId}.peso`;
  // Aviso si los pesos de un nivel no llegan a 100 % (no impide guardar).
  const idAviso = (nivel: string | null) => `aviso-suma-${nivel ?? "raiz"}`;
  const sumaBaja = (nivel: string | null) => {
    const suma = sumaDelNivel(borrador, nivel, activa?.id);
    return suma !== null && suma > 0 && suma < 100 - 1e-9 ? suma : null;
  };
  const aviso = (nivel: string | null, nombreNivel: string) => {
    const suma = sumaBaja(nivel);
    if (suma === null) return null;
    return (
      <p id={idAviso(nivel)} className="text-sm text-alerta">
        {t("sumaBaja", {
          nivel: nombreNivel,
          suma: new Intl.NumberFormat("es", {
            maximumFractionDigits: 2,
          }).format(suma),
        })}
      </p>
    );
  };
  const botonRepartir = (nivel: string | null, etiqueta: string) => (
    <button
      type="button"
      aria-label={etiqueta}
      onClick={() => {
        setBorrador((b) => repartir(b, nivel, activa?.id));
        const filas =
          nivel === null
            ? borrador.componentes
            : (borrador.componentes.find((c) => c.id === nivel)?.hijos ?? []);
        limpiar(...filas.map((f) => claveDePeso(f.id)));
      }}
      className="min-h-11 text-md font-semibold text-enlace underline-offset-4 hover:underline"
    >
      {t("repartir")}
    </button>
  );

  const fila = (
    f: FilaBorrador,
    posicion: string,
    enBloque: boolean,
    nivel: string | null,
  ) => (
    <Fila
      key={f.id}
      avisoPeso={sumaBaja(nivel) === null ? undefined : idAviso(nivel)}
      fila={activa ? { ...f, peso: activa.pesos[f.id] ?? "" } : f}
      posicion={posicion}
      enBloque={enBloque}
      avanzadas={avanzadas}
      errores={conErrorDePeso(errores, f.id, claveDePeso(f.id))}
      mensaje={mensaje}
      alCambiar={({ peso, ...campos }) => {
        setBorrador((b) => {
          // Sin formas, el peso es de la fila; con formas, de la pestaña.
          const propios =
            !activa && peso !== undefined ? { ...campos, peso } : campos;
          let nuevo = cambiar(b, f.id, propios);
          if (activa && peso !== undefined)
            nuevo = cambiarPeso(nuevo, activa.id, f.id, peso);
          return nuevo;
        });
        limpiar(
          ...Object.keys(campos).map((campo) => `${f.id}.${campo}`),
          ...(peso !== undefined ? [claveDePeso(f.id)] : []),
        );
      }}
      alQuitar={() => {
        setBorrador((b) => quitar(b, f.id));
        limpiar(`${f.id}.nombre`, `${f.id}.peso`, `${f.id}.minimo`);
      }}
    />
  );

  const hayErrores = Object.keys(errores).length > 0;

  return (
    <>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={(e) => {
          e.preventDefault();
          guardar(plantillaId ? "actualizar" : "cerrar");
        }}
      >
        <header className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3 sm:px-6">
          <h2 id="editor-titulo" className="text-lg font-bold">
            {plantillaId
              ? t("tituloActualizar")
              : original
                ? t("tituloEditar")
                : t("tituloNueva")}
          </h2>
          <button
            type="button"
            onClick={alTerminar}
            aria-label={t("cerrar")}
            className="flex size-11 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-texto"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
              <path
                d="m4 4 8 8M12 4l-8 8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <PestanasFormas
          formas={formas}
          activa={activa}
          alActivar={setFormaActiva}
          alAnadir={() => {
            const { borrador: nuevo, id } = anadirForma(
              borrador,
              activa?.id,
              {
                primera: t("formas.continua"),
                nueva: (n) => t("formas.nueva", { n }),
              },
              nuevoId,
            );
            setBorrador(nuevo);
            setFormaActiva(id);
          }}
          errores={errores}
        />

        <div
          ref={cuerpo}
          role="tabpanel"
          id={ID_PANEL}
          aria-labelledby={idPestana(activa?.id)}
          className="flex-1 overflow-y-auto px-4 pt-5 pb-8 sm:px-6"
        >
          {formas && activa && (
            <CabeceraForma
              formas={formas}
              forma={activa}
              filas={borrador.componentes}
              errores={errores}
              mensaje={mensaje}
              alCambiarModo={(modo) => setBorrador((b) => cambiarModo(b, modo))}
              alCambiarNombre={(nombre) => {
                setBorrador((b) => cambiarForma(b, activa.id, { nombre }));
                limpiar(`forma.${activa.id}.nombre`);
              }}
              alAnadirCondicion={() => {
                const id = nuevoId();
                setBorrador((b) => anadirCondicion(b, activa.id, () => id));
              }}
              alCambiarCondicion={(id, campos) => {
                setBorrador((b) => cambiarCondicion(b, id, campos));
                limpiar(`condicion.${id}.nota`);
              }}
              alQuitarCondicion={(id) => {
                setBorrador((b) => quitarCondicion(b, id));
                limpiar(`condicion.${id}.nota`);
              }}
            />
          )}
          <div className={unir("flex flex-col gap-4", formas && "mt-6")}>
            <Campo
              id="editor-nombre"
              etiqueta={t("nombre")}
              value={borrador.nombre}
              onChange={(e) => {
                setBorrador((b) => ({ ...b, nombre: e.target.value }));
                limpiar("nombre");
              }}
              error={mensaje(errores.nombre)}
              autoComplete="off"
              maxLength={120}
            />
            <Campo
              id="editor-codigo"
              etiqueta={t("codigo")}
              ayuda={t("codigoAyuda")}
              value={borrador.codigo}
              onChange={(e) => {
                setBorrador((b) => ({ ...b, codigo: e.target.value }));
                limpiar("codigo");
              }}
              error={mensaje(errores.codigo)}
              autoComplete="off"
              maxLength={20}
              className="sm:max-w-xs"
            />
            <Campo
              id="editor-ects"
              etiqueta={t("ects")}
              value={borrador.ajustes.ects}
              onChange={(e) => {
                setBorrador((b) => cambiarAjuste(b, "ects", e.target.value));
                limpiar("ects");
              }}
              error={mensaje(errores.ects)}
              inputMode="decimal"
              autoComplete="off"
              className="max-w-32"
            />
          </div>

          <h3 className="mt-8 text-md font-bold">{t("evaluacion")}</h3>
          <p className="mt-1 text-sm text-texto-suave">
            {formas ? t("evaluacionAyudaFormas") : t("evaluacionAyuda")}
          </p>

          <div className="mt-4 flex flex-col gap-3">
            {borrador.componentes.map((c, i) =>
              c.hijos ? (
                <div
                  key={c.id}
                  className="flex flex-col gap-3 border-l-2 border-linea pl-3"
                >
                  {fila(c, t("bloque", { n: i + 1 }), false, null)}
                  <div className="flex flex-col gap-3 pl-3">
                    {c.hijos.map((h, j) =>
                      fila(
                        h,
                        t("elementoDe", { n: j + 1, bloque: i + 1 }),
                        true,
                        c.id,
                      ),
                    )}
                    {aviso(c.id, c.nombre.trim() || t("bloque", { n: i + 1 }))}
                  </div>
                  {errores[`${c.id}.hijos`] && (
                    <p className="text-sm text-alerta">
                      {mensaje(errores[`${c.id}.hijos`])}
                    </p>
                  )}
                  <div className="ml-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <Boton
                      variante="anadir"
                      onClick={() => {
                        setBorrador((b) => anadirElemento(b, c.id, nuevoId));
                        limpiar(`${c.id}.hijos`);
                      }}
                    >
                      {c.nombre.trim()
                        ? t("anadirElementoA", { bloque: c.nombre.trim() })
                        : t("anadirElementoABloque")}
                    </Boton>
                    {c.hijos.length > 1 &&
                      botonRepartir(
                        c.id,
                        t("repartirEn", {
                          nivel: c.nombre.trim() || t("bloque", { n: i + 1 }),
                        }),
                      )}
                  </div>
                </div>
              ) : (
                fila(c, t("elemento", { n: i + 1 }), false, null)
              ),
            )}
          </div>
          <div className="mt-3">{aviso(null, t("laAsignatura"))}</div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3">
            <Boton
              variante="anadir"
              onClick={() =>
                setBorrador((b) => anadirElemento(b, null, nuevoId))
              }
            >
              {t("anadirElemento")}
            </Boton>
            <Boton
              variante="anadir"
              onClick={() => setBorrador((b) => anadirBloque(b, nuevoId))}
            >
              {t("anadirBloque")}
            </Boton>
            {borrador.componentes.length > 1 &&
              botonRepartir(
                null,
                t("repartirEn", { nivel: t("laAsignatura") }),
              )}
          </div>

          <button
            type="button"
            aria-expanded={avanzadas}
            onClick={() => setAvanzadas((a) => !a)}
            className="mt-6 inline-flex min-h-11 items-center gap-2 text-md font-semibold text-enlace underline-offset-4 hover:underline"
          >
            {avanzadas ? t("ocultarAvanzadas") : t("mostrarAvanzadas")}
            <svg
              viewBox="0 0 16 16"
              aria-hidden="true"
              className={unir(
                "size-4 transition-transform duration-(--duracion-media) ease-salida",
                avanzadas && "rotate-180",
              )}
            >
              <path
                d="m4 6 4 4 4-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {avanzadas && (
            <>
              <p className="mt-1 text-sm text-texto-suave">
                {t("avanzadasAyuda")}
              </p>
              <AjustesAvanzados
                ajustes={borrador.ajustes}
                escala={escala}
                errores={errores}
                mensaje={mensaje}
                alCambiarEscala={(clave) => {
                  setBorrador((b) => cambiarEscala(b, clave));
                  limpiar(
                    "objetivo",
                    "tope",
                    "escala.min",
                    "escala.max",
                    "escala.aprobado",
                    "escala.decimales",
                  );
                }}
                alCambiarCampoEscala={(campo, texto) => {
                  setBorrador((b) => cambiarCampoEscala(b, campo, texto));
                  limpiar(`escala.${campo}`);
                }}
                alCambiarAjuste={(campo, texto) => {
                  setBorrador((b) => cambiarAjuste(b, campo, texto));
                  limpiar(campo);
                }}
              />
              <EditorBonus
                bonus={borrador.bonus}
                filas={borrador.componentes}
                errores={errores}
                mensaje={mensaje}
                alAnadir={() => setBorrador((b) => anadirBonus(b, nuevoId))}
                alQuitar={() => setBorrador(quitarBonus)}
                alCambiar={(campos) => {
                  setBorrador((b) => cambiarBonus(b, campos));
                  limpiar(
                    ...Object.keys(campos).map((campo) => `bonus.${campo}`),
                  );
                }}
                alAnadirCondicion={() =>
                  setBorrador((b) => anadirCondicionBonus(b, nuevoId))
                }
                alCambiarCondicion={(id, campos) => {
                  setBorrador((b) => cambiarCondicionBonus(b, id, campos));
                  limpiar(`bonus.condicion.${id}`);
                }}
                alQuitarCondicion={(id) =>
                  setBorrador((b) => quitarCondicionBonus(b, id))
                }
              />
            </>
          )}
          {formas && activa && (
            <AccionesForma
              primera={activa === formas.lista[0]}
              ultima={activa === formas.lista.at(-1)}
              alMover={(delta) =>
                setBorrador((b) => moverForma(b, activa.id, delta))
              }
              alQuitar={() => {
                setBorrador((b) => quitarForma(b, activa.id));
                setFormaActiva(undefined);
              }}
            />
          )}
        </div>

        {confirmando && (
          <ConfirmarEscala
            abierta
            de={confirmando.de}
            a={confirmando.r.asignatura.escala}
            alConfirmar={() => {
              setConfirmando(null);
              enviar(confirmando.r, alGuardar, { confirmarEscala: true });
            }}
            alCancelar={() => setConfirmando(null)}
          />
        )}
        <footer className="flex flex-col gap-3 border-t border-linea px-4 py-3 sm:px-6">
          {hayErrores && (
            <p role="alert" className="text-md text-alerta">
              {errores.general
                ? t(`errores.${errores.general}`)
                : errores.componentes
                  ? t("errores.sinComponentes")
                  : t("errores.resumen")}
            </p>
          )}
          {enConflicto ? (
            <div role="alert" className="flex flex-col gap-3">
              <p className="text-md">
                <strong>{t("conflicto.titulo")}</strong>{" "}
                <span className="text-texto-suave">{t("conflicto.texto")}</span>
              </p>
              <div className="flex flex-wrap gap-3">
                <Boton
                  disabled={guardando}
                  onClick={() => {
                    const r = enConflicto;
                    setEnConflicto(null);
                    enviar(r, alGuardar, { forzar: true });
                  }}
                >
                  {t("conflicto.guardarMia")}
                </Boton>
                <Boton
                  variante="secundario"
                  onClick={() => {
                    alTerminar();
                    router.refresh();
                  }}
                >
                  {t("conflicto.verGuardada")}
                </Boton>
              </div>
            </div>
          ) : eliminando && original ? (
            <div className="flex flex-col gap-3">
              <p className="text-md">
                <strong>
                  {t("confirmarEliminar", { nombre: original.nombre })}
                </strong>{" "}
                <span className="text-texto-suave">
                  {t("confirmarEliminarTexto")}
                </span>
              </p>
              {falloAlBorrar && (
                <p role="alert" className="text-md text-alerta">
                  {t("errores.borrar")}
                </p>
              )}
              <div className="flex gap-3">
                <Boton
                  variante="peligro"
                  disabled={borrando}
                  onClick={() =>
                    empezarBorrado(async () => {
                      const { ok } = await borrarAsignatura(
                        semestreId,
                        original.id,
                      );
                      if (ok) alTerminar();
                      else setFalloAlBorrar(true);
                    })
                  }
                >
                  {borrando ? t("eliminando") : t("eliminar")}
                </Boton>
                <Boton
                  variante="secundario"
                  onClick={() => {
                    setEliminando(false);
                    setFalloAlBorrar(false);
                  }}
                >
                  {t("cancelar")}
                </Boton>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              {plantillaId ? (
                <Boton type="submit" variante="publicar" disabled={guardando}>
                  {guardando ? t("actualizando") : t("actualizar")}
                </Boton>
              ) : (
                <Boton type="submit" disabled={guardando}>
                  {guardando ? t("guardando") : t("guardar")}
                </Boton>
              )}
              {original && !plantillaId && (
                <Boton
                  variante="publicar"
                  disabled={guardando}
                  onClick={() => guardar("publicar")}
                >
                  {t("publicar")}
                </Boton>
              )}
              <Boton variante="secundario" onClick={alTerminar}>
                {t("cancelar")}
              </Boton>
              {original && !plantillaId && (
                <button
                  type="button"
                  onClick={() => setEliminando(true)}
                  className="ml-auto inline-flex min-h-11 items-center text-md font-semibold text-alerta underline-offset-4 hover:underline"
                >
                  {t("eliminarAsignatura")}
                </button>
              )}
            </div>
          )}
        </footer>
      </form>
      {/* Fuera del formulario: dentro tiene los suyos. */}
      {actualizada && (
        <VentanaActualizada
          resultado={actualizada}
          // Si ha fallado, se sigue en el editor.
          alCerrar={() =>
            actualizada.ok ? alTerminar() : setActualizada(null)
          }
        />
      )}
      {publicando && (
        <VentanaPublicar
          asignatura={publicando}
          datos={publicar}
          alCerrar={() => setPublicando(null)}
        />
      )}
    </>
  );
}

type PropsFila = {
  /** Id del aviso de suma de su nivel, si lo hay: se lee junto al peso. */
  avisoPeso?: string | undefined;
  fila: FilaBorrador;
  /** "Elemento 2", "Bloque 1"…: nombre del grupo para los lectores de pantalla. */
  posicion: string;
  enBloque: boolean;
  /** Con las opciones avanzadas se muestra la columna de mínimos. */
  avanzadas: boolean;
  errores: ErroresBorrador;
  mensaje: (
    codigo: CodigoError | undefined,
    campo?: string,
  ) => string | undefined;
  alCambiar: (
    campos: Partial<Pick<FilaBorrador, "nombre" | "peso" | "minimo">>,
  ) => void;
  alQuitar: () => void;
};

/** Una fila del editor: nombre, peso, mínimo (si hay avanzadas) y quitar. */
function Fila({
  avisoPeso,
  fila,
  posicion,
  avanzadas,
  errores,
  mensaje,
  alCambiar,
  alQuitar,
}: PropsFila) {
  const t = useTranslations("Editor");
  const id = (campo: string) => `fila-${fila.id}-${campo}`;
  const error = (campo: string) =>
    mensaje(errores[`${fila.id}.${campo}`], campo);
  const errorNombre = error("nombre");
  const errorPeso = error("peso");
  const errorMinimo = error("minimo");
  const textos = [errorNombre, errorPeso, errorMinimo].filter(Boolean);
  const esBloque = fila.hijos != null;

  const entrada = (invalido: boolean) =>
    unir(
      "h-11 w-full rounded-control border bg-panel px-3 text-base text-texto",
      "transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto",
      invalido ? "border-alerta" : "border-borde-control",
    );

  return (
    <div role="group" aria-label={posicion} className="flex flex-col gap-1.5">
      <div
        className={unir(
          "grid items-end gap-x-2 gap-y-2",
          // Sin mínimos cabe en una línea también en el móvil.
          avanzadas
            ? "grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_2.75rem] max-sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem]"
            : "grid-cols-[minmax(0,1fr)_5.5rem_2.75rem]",
        )}
      >
        <div
          className={unir(
            "flex flex-col gap-1",
            avanzadas && "max-sm:col-span-3",
          )}
        >
          <label htmlFor={id("nombre")} className="text-xs text-texto-suave">
            {esBloque ? t("nombreBloque") : t("nombreElemento")}
          </label>
          <input
            id={id("nombre")}
            value={fila.nombre}
            onChange={(e) => alCambiar({ nombre: e.target.value })}
            aria-invalid={errorNombre ? true : undefined}
            aria-describedby={errorNombre ? id("errores") : undefined}
            autoComplete="off"
            maxLength={120}
            className={unir(
              entrada(!!errorNombre),
              esBloque && "font-semibold",
            )}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={id("peso")} className="text-xs text-texto-suave">
            {t("peso")}
          </label>
          <input
            id={id("peso")}
            value={fila.peso}
            onChange={(e) => alCambiar({ peso: e.target.value })}
            inputMode="decimal"
            aria-invalid={errorPeso ? true : undefined}
            aria-describedby={
              unir(errorPeso && id("errores"), avisoPeso) || undefined
            }
            autoComplete="off"
            className={unir(entrada(!!errorPeso), "text-right tabular-nums")}
          />
        </div>
        {avanzadas && (
          <div className="flex flex-col gap-1">
            <label htmlFor={id("minimo")} className="text-xs text-texto-suave">
              {t("minimo")}
            </label>
            <input
              id={id("minimo")}
              value={fila.minimo}
              onChange={(e) => alCambiar({ minimo: e.target.value })}
              inputMode="decimal"
              aria-invalid={errorMinimo ? true : undefined}
              aria-describedby={errorMinimo ? id("errores") : undefined}
              autoComplete="off"
              className={unir(
                entrada(!!errorMinimo),
                "text-right tabular-nums",
              )}
            />
          </div>
        )}
        <button
          type="button"
          onClick={alQuitar}
          aria-label={t("quitar", { que: fila.nombre || posicion })}
          className="flex size-11 items-center justify-center rounded-control text-texto-suave transition-colors duration-(--duracion-rapida) ease-salida hover:bg-hover hover:text-alerta"
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
            <path
              d="M3 4.5h10M6.5 4.5V3h3v1.5M5 4.5l.6 8.5h4.8l.6-8.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      {textos.length > 0 && (
        <p id={id("errores")} className="text-sm text-alerta">
          {textos.join(" ")}
        </p>
      )}
    </div>
  );
}

/** ¿Algún componente del borrador tiene mínimo escrito? */
function tieneMinimos(filas: FilaBorrador[]): boolean {
  return filas.some(
    (f) => f.minimo.trim() !== "" || tieneMinimos(f.hijos ?? []),
  );
}

/** Los errores, con el del peso de la forma abierta como si fuera el de la fila. */
function conErrorDePeso(
  errores: ErroresBorrador,
  filaId: string,
  clave: string,
): ErroresBorrador {
  const resto = { ...errores };
  delete resto[`${filaId}.peso`];
  const error = errores[clave];
  return error ? { ...resto, [`${filaId}.peso`]: error } : resto;
}

/** Lo que se envía al servidor: el borrador ya convertido sin errores. */
type Guardable = Extract<ReturnType<typeof aAsignatura>, { ok: true }>;
