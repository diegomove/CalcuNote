"use client";

import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Boton, Campo, unir } from "@/components/ui";
import { escalasPredefinidas, type Asignatura } from "@/domain";
import { guardarAsignatura } from "@/server/asignaturas/acciones";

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
  type FormasBorrador,
} from "./borrador";
import { FormasEditor } from "./formas-editor";

export type AsignaturaEditable = {
  id: string;
  nombre: string;
  codigo: string | null;
  asignatura: Asignatura;
};

const PARAMETRO = "editar";
const nuevoId = () => crypto.randomUUID();

// Si el editor se abrió desde la propia app, cerrar es volver atrás en el
// historial (así el botón "atrás" del móvil también lo cierra). Si se llegó
// con el enlace ya abierto, cerrar solo quita el parámetro.
let abiertoDesdeLaApp = false;

/** Abre el editor: "nueva" o el id de una asignatura. */
export function useAbrirEditor() {
  const router = useRouter();
  const ruta = usePathname();
  return (valor: string) => {
    abiertoDesdeLaApp = true;
    router.push(`${ruta}?${PARAMETRO}=${valor}`, { scroll: false });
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
}: {
  semestreId: string;
  asignaturas: AsignaturaEditable[];
}) {
  const parametros = useSearchParams();
  const router = useRouter();
  const ruta = usePathname();
  const dialogo = useRef<HTMLDialogElement>(null);

  const valor = parametros.get(PARAMETRO);
  const original = asignaturas.find((a) => a.id === valor);
  const abierto = valor === "nueva" || original != null;

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  const cerrar = () => {
    if (abiertoDesdeLaApp) {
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
          alTerminar={cerrar}
        />
      )}
    </dialog>
  );
}

function Formulario({
  semestreId,
  original,
  alTerminar,
}: {
  semestreId: string;
  original: AsignaturaEditable | undefined;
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
  // Mínimos y formas de evaluar: ocultos salvo que ya se usen.
  const [avanzadas, setAvanzadas] = useState(
    () => tieneMinimos(borrador.componentes) || tieneFormas(borrador),
  );
  // Pestaña abierta en cada nivel con formas (la raíz es "raiz").
  const [formaActiva, setFormaActiva] = useState<Record<string, string>>({});
  const activar = (nivel: string | null) => (formaId: string) =>
    setFormaActiva((a) => ({ ...a, [nivel ?? "raiz"]: formaId }));
  const formasProps = (nivel: string | null) => ({
    nivel,
    cambiar: setBorrador,
    activa: formaActiva[nivel ?? "raiz"],
    alActivar: activar(nivel),
    errores,
    limpiar,
    mensaje,
    nuevoId,
  });
  const cuerpo = useRef<HTMLDivElement>(null);
  const escala = original?.asignatura.escala ?? escalasPredefinidas.espana;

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

  const guardar = () => {
    const r = aAsignatura(borrador, escala, original?.asignatura);
    if (!r.ok) {
      setErrores(r.errores);
      // Un campo avanzado con error tiene que verse para poder corregirlo:
      // se despliegan las opciones y se abre la pestaña de la forma.
      const claves = Object.keys(r.errores);
      if (
        claves.some(
          (k) =>
            k.endsWith(".minimo") ||
            k.startsWith("forma.") ||
            k.startsWith("condicion."),
        )
      )
        setAvanzadas(true);
      // En cada nivel, se abre la primera forma con algún error.
      for (const { nivel, formas } of nivelesConFormas(borrador)) {
        const conError = formas.lista.find((f) =>
          claves.some(
            (k) =>
              k.startsWith(`forma.${f.id}.`) ||
              f.condiciones.some((c) => k === `condicion.${c.id}.nota`),
          ),
        );
        if (conError) activar(nivel)(conError.id);
      }
      setIntentos((n) => n + 1);
      return;
    }
    setErrores({});
    empezar(async () => {
      const { ok } = await guardarAsignatura({
        semestreId,
        asignaturaId: original?.id,
        nombre: r.nombre,
        codigo: r.codigo,
        estructura: r.asignatura,
      });
      if (ok) alTerminar();
      else setErrores({ general: "guardar" });
    });
  };

  const fila = (
    f: FilaBorrador,
    posicion: string,
    enBloque: boolean,
    // Si su nivel tiene formas de evaluar, el peso lo pone cada forma.
    conPeso: boolean,
  ) => (
    <Fila
      key={f.id}
      fila={f}
      posicion={posicion}
      enBloque={enBloque}
      conPeso={conPeso}
      avanzadas={avanzadas}
      errores={errores}
      mensaje={mensaje}
      alCambiar={(campos) => {
        setBorrador((b) => cambiar(b, f.id, campos));
        limpiar(...Object.keys(campos).map((campo) => `${f.id}.${campo}`));
      }}
      alQuitar={() => {
        setBorrador((b) => quitar(b, f.id));
        limpiar(`${f.id}.nombre`, `${f.id}.peso`, `${f.id}.minimo`);
      }}
    />
  );

  const hayErrores = Object.keys(errores).length > 0;

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        guardar();
      }}
    >
      <header className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3 sm:px-6">
        <h2 id="editor-titulo" className="text-lg font-bold">
          {original ? t("tituloEditar") : t("tituloNueva")}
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

      <div
        ref={cuerpo}
        className="flex-1 overflow-y-auto px-4 pt-5 pb-8 sm:px-6"
      >
        <div className="flex flex-col gap-4">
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
        </div>

        <h3 className="mt-8 text-md font-bold">{t("evaluacion")}</h3>
        <p className="mt-1 text-sm text-texto-suave">
          {tieneFormas(borrador)
            ? t("evaluacionAyudaFormas")
            : t("evaluacionAyuda")}
        </p>

        <div className="mt-4 flex flex-col gap-3">
          {borrador.componentes.map((c, i) =>
            c.hijos ? (
              <div
                key={c.id}
                className="flex flex-col gap-3 border-l-2 border-linea pl-3"
              >
                {fila(c, t("bloque", { n: i + 1 }), false, !borrador.formas)}
                <div className="flex flex-col gap-3 pl-3">
                  {c.hijos.map((h, j) =>
                    fila(
                      h,
                      t("elementoDe", { n: j + 1, bloque: i + 1 }),
                      true,
                      !c.formas,
                    ),
                  )}
                </div>
                {errores[`${c.id}.hijos`] && (
                  <p className="text-sm text-alerta">
                    {mensaje(errores[`${c.id}.hijos`])}
                  </p>
                )}
                <Boton
                  variante="anadir"
                  className="ml-3 self-start"
                  onClick={() => {
                    setBorrador((b) => anadirElemento(b, c.id, nuevoId));
                    limpiar(`${c.id}.hijos`);
                  }}
                >
                  {c.nombre.trim()
                    ? t("anadirElementoA", { bloque: c.nombre.trim() })
                    : t("anadirElementoABloque")}
                </Boton>
                {avanzadas && (
                  <div className="pl-3">
                    <FormasEditor
                      {...formasProps(c.id)}
                      nombreBloque={c.nombre}
                      formas={c.formas}
                      elementos={c.hijos}
                    />
                  </div>
                )}
              </div>
            ) : (
              fila(c, t("elemento", { n: i + 1 }), false, !borrador.formas)
            ),
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <Boton
            variante="anadir"
            onClick={() => setBorrador((b) => anadirElemento(b, null, nuevoId))}
          >
            {t("anadirElemento")}
          </Boton>
          <Boton
            variante="anadir"
            onClick={() => setBorrador((b) => anadirBloque(b, nuevoId))}
          >
            {t("anadirBloque")}
          </Boton>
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
            <FormasEditor
              {...formasProps(null)}
              formas={borrador.formas}
              elementos={borrador.componentes}
            />
          </>
        )}
      </div>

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
        <div className="flex gap-3">
          <Boton type="submit" disabled={guardando}>
            {guardando ? t("guardando") : t("guardar")}
          </Boton>
          <Boton variante="secundario" onClick={alTerminar}>
            {t("cancelar")}
          </Boton>
        </div>
      </footer>
    </form>
  );
}

type PropsFila = {
  fila: FilaBorrador;
  /** "Elemento 2", "Bloque 1"…: nombre del grupo para los lectores de pantalla. */
  posicion: string;
  enBloque: boolean;
  /** Sin peso propio cuando lo da cada forma de evaluar. */
  conPeso: boolean;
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
  fila,
  posicion,
  conPeso,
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
          // Con peso y mínimo, en el móvil el nombre va en su propia línea.
          conPeso && avanzadas
            ? "grid-cols-[minmax(0,1fr)_5.5rem_5.5rem_2.75rem] max-sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.75rem]"
            : conPeso || avanzadas
              ? "grid-cols-[minmax(0,1fr)_5.5rem_2.75rem]"
              : "grid-cols-[minmax(0,1fr)_2.75rem]",
        )}
      >
        <div
          className={unir(
            "flex flex-col gap-1",
            conPeso && avanzadas && "max-sm:col-span-3",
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
        {conPeso && (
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
              aria-describedby={errorPeso ? id("errores") : undefined}
              autoComplete="off"
              className={unir(entrada(!!errorPeso), "text-right tabular-nums")}
            />
          </div>
        )}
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

/** La raíz y cada bloque que tienen formas de evaluar. */
function nivelesConFormas(
  b: Borrador,
): { nivel: string | null; formas: FormasBorrador }[] {
  const deFilas = (
    filas: FilaBorrador[],
  ): ReturnType<typeof nivelesConFormas> =>
    filas.flatMap((f) => [
      ...(f.formas ? [{ nivel: f.id, formas: f.formas }] : []),
      ...deFilas(f.hijos ?? []),
    ]);
  return [
    ...(b.formas ? [{ nivel: null, formas: b.formas }] : []),
    ...deFilas(b.componentes),
  ];
}

function tieneFormas(b: Borrador): boolean {
  return nivelesConFormas(b).length > 0;
}
