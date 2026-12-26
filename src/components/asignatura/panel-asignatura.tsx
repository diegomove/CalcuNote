"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";

import { Nota, unir } from "@/components/ui";
import {
  calcularAsignatura,
  formatearNota,
  type Asignatura,
  type Bonus,
  type Componente,
  type OpcionAplicada,
  type OpcionesEvaluacion,
  type ResultadoAsignatura,
} from "@/domain";

import {
  conElegida,
  conNota,
  formaAplicada,
  heredadosBajo,
  hojasConPeso,
  nombresPorId,
  pesoEnNivel,
  type Heredados,
} from "./arbol";
import { Tira, type TrozoTira } from "./tira";

type Props = {
  nombre: string;
  /** Código corto de la asignatura (p. ej. "PRO"). Opcional y no único. */
  codigo?: string;
  asignatura: Asignatura;
  abiertaAlEmpezar?: boolean;
  /** Se llama tras cada cambio de nota, con el árbol nuevo (para guardarlo). */
  alCambiar?: (asignatura: Asignatura) => void;
  /** Contenido al final del desplegable (p. ej. "Editar evaluación"). */
  pie?: ReactNode;
  /** Aviso bajo el panel, p. ej. si una nota no se ha podido guardar. */
  aviso?: string | null;
  /** El asa para reordenar las asignaturas del semestre (issue #12). */
  asa?: ReactNode;
  /**
   * Notas que llegan de fuera (guardadas en otro sitio, issue #10): cada vez
   * que cambia, el panel pasa a mostrarla.
   */
  externa?: Asignatura | null;
  /** Bajo el panel, p. ej. la pregunta de un conflicto. */
  debajo?: ReactNode;
};

type Calculado = Extract<ResultadoAsignatura, { valida: true }>;
type Traducir = ReturnType<typeof useTranslations>;

/**
 * Panel de una asignatura (ADR-0015): la tira como borde superior, el nombre y
 * la nota, y al desplegar un campo por componente. Cada cambio de nota se
 * recalcula con el motor de src/domain.
 *
 * Los elementos se actualizan en el sitio (key estables), así que las
 * transiciones de CSS se ven al cambiar una nota o al desplegar.
 */
export function PanelAsignatura({
  nombre,
  codigo,
  asignatura: inicial,
  abiertaAlEmpezar = false,
  alCambiar,
  pie,
  aviso,
  asa,
  externa = null,
  debajo,
}: Props) {
  const t = useTranslations("Asignatura");
  const id = useId();
  const [asignatura, setAsignatura] = useState(inicial);
  // Lo que llega de fuera sustituye a lo que se ve (sin volver a montar el
  // panel: se queda abierto y con el foco donde estaba).
  const [deFuera, setDeFuera] = useState(externa);
  if (externa !== deFuera) {
    setDeFuera(externa);
    if (externa) setAsignatura(externa);
  }
  const [abierta, setAbierta] = useState(abiertaAlEmpezar);

  const resultado = useMemo(() => calcularAsignatura(asignatura), [asignatura]);
  const { escala } = asignatura;
  const nombres = useMemo(() => nombresPorId(asignatura), [asignatura]);
  const fmt = (n: number, redondeo: "abajo" | "arriba" = "abajo") =>
    formatearNota(n, escala, { redondeo });

  const calculado = resultado.valida ? resultado : null;
  const aplicadas = calculado?.opcionesAplicadas ?? [];
  const necesaria = calculado?.notaNecesaria;
  const imposible = necesaria?.tipo === "imposible";

  /** Lo que se muestra en un hueco: la nota necesaria, o el mínimo si ya está asegurado. */
  const textoHueco = (hojaId: string): string | null => {
    if (necesaria?.tipo === "por_hueco") {
      const n = necesaria.notas[hojaId];
      return n == null ? null : fmt(n, "arriba");
    }
    if (necesaria?.tipo === "asegurado") return fmt(escala.min);
    return null;
  };

  const trozos: TrozoTira[] = hojasConPeso(asignatura, aplicadas)
    .filter((h) => h.peso > 0)
    .map((h) => ({
      id: h.id,
      nombre: h.nombre,
      peso: h.peso,
      texto: h.nota != null ? fmt(h.nota) : (textoHueco(h.id) ?? "—"),
      estado:
        h.nota != null ? "evaluado" : imposible ? "imposible" : "pendiente",
    }));

  const motivo = explicar(resultado, calculado, nombres, fmt, t);

  // Con «la que dé más nota» o «depende de una condición», qué forma cuenta.
  const forma = formaAplicada(
    asignatura,
    aplicadas,
    calculado?.opcionesPosibles ?? [],
  );
  const textoForma =
    forma &&
    (forma.pendientes.length === 0
      ? forma.nombre
      : t("formaSi", {
          forma: forma.nombre,
          condiciones: new Intl.ListFormat("es", {
            type: "conjunction",
          }).format(
            forma.pendientes.map((p) =>
              t("condicion", {
                elemento: nombres.get(p.componenteId) ?? "",
                nota: fmt(p.minimo),
              }),
            ),
          ),
        }));
  const suspensa = calculado?.estado === "suspensa";
  // Saque lo que saque en lo que queda, ya no puede suspender.
  const aprobada = calculado?.estado === "aprobada";

  const cambiarNota = (hojaId: string, nota: number | null) => {
    const nueva = conNota(asignatura, hojaId, nota);
    setAsignatura(nueva);
    alCambiar?.(nueva);
  };

  // «La que yo elija»: el alumno cambia de forma aquí y la nota se recalcula.
  const elegirForma = (bloqueId: string | null, opcionId: string) => {
    const nueva = conElegida(asignatura, bloqueId, opcionId);
    setAsignatura(nueva);
    alCambiar?.(nueva);
  };

  const props = {
    aplicadas,
    escala,
    textoHueco,
    imposible,
    cambiarNota,
    elegirForma,
    t,
  };

  return (
    <article className="group/panel flex flex-col overflow-hidden rounded-panel border border-linea bg-panel">
      <Tira trozos={trozos} />
      {/* Patrón de desplegable de WAI-ARIA: el encabezado envuelve al botón
          (un botón no puede contener un encabezado). */}
      {/* El asa, si la hay, a la izquierda del encabezado (fuera del botón:
          un botón no puede contener otro). Con el ratón encima del panel, o
          el foco de teclado dentro, entra por la izquierda y empuja el nombre;
          en táctil, donde no hay «encima», se ve siempre y más ancha. */}
      <div className="flex items-center">
        {asa && (
          <div className="flex w-0 shrink-0 overflow-hidden pl-0 opacity-0 transition-[width,opacity,padding] duration-(--duracion-media) ease-salida group-hover/panel:w-9 group-hover/panel:pl-2 group-hover/panel:opacity-100 group-has-focus-visible/panel:w-9 group-has-focus-visible/panel:pl-2 group-has-focus-visible/panel:opacity-100 motion-reduce:transition-none [@media(hover:none)]:w-13 [@media(hover:none)]:pl-2 [@media(hover:none)]:opacity-100">
            {asa}
          </div>
        )}
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            aria-expanded={abierta}
            aria-controls={`${id}-detalle`}
            onClick={() => setAbierta((a) => !a)}
            className={unir(
              "flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 px-4.5 pt-3.5 pb-4 text-left transition-[background-color,padding] duration-(--duracion-media) ease-salida hover:bg-hover motion-reduce:transition-none",
              // Con el asa fuera, el nombre se arrima a ella.
              Boolean(asa) &&
                "group-hover/panel:pl-1.5 group-has-focus-visible/panel:pl-1.5 [@media(hover:none)]:pl-1.5",
            )}
          >
            <span className="flex min-w-0 flex-col">
              <span className="flex items-center gap-2 text-lg font-bold">
                {nombre}
                <Flecha abierta={abierta} />
              </span>
              {(codigo || asignatura.creditos !== undefined) && (
                <span className="flex gap-3 text-sm text-texto-suave">
                  {codigo && <span className="font-medium">{codigo}</span>}
                  {asignatura.creditos !== undefined && (
                    <span>
                      {t("ects", {
                        ects: new Intl.NumberFormat("es-ES").format(
                          asignatura.creditos,
                        ),
                      })}
                    </span>
                  )}
                </span>
              )}
              {textoForma && (
                <span className="text-sm text-texto-suave">{textoForma}</span>
              )}
            </span>
            <span
              className={unir(
                "text-nota font-medium tracking-tight",
                suspensa && "text-alerta",
                aprobada && "text-aprobado",
              )}
            >
              {calculado ? (
                <>
                  <Nota>{fmt(calculado.notaActual)}</Nota>
                  {/* El verde y el rojo, también para quien no ve el color. */}
                  {(aprobada || suspensa) && (
                    <span className="sr-only">
                      {t(aprobada ? "estadoAprobada" : "estadoSuspensa")}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-texto-suave">—</span>
              )}
            </span>
          </button>
        </h2>
      </div>

      {/* El desplegable anima la fila de la rejilla de 0fr a 1fr: así se anima la
          altura real del contenido sin medirla. `inert` lo saca del foco al cerrar. */}
      <div
        id={`${id}-detalle`}
        inert={!abierta}
        className={unir(
          "grid transition-[grid-template-rows] duration-(--duracion-media) ease-salida",
          abierta ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="min-h-0 overflow-hidden px-4.5">
          <Nivel
            componentes={asignatura.componentes}
            evaluacion={asignatura.evaluacion}
            bloqueId={null}
            {...props}
          />
          <FilaBonus
            bonus={asignatura.bonus}
            className="border-t border-linea"
            {...props}
          />
          <SelectorForma
            evaluacion={asignatura.evaluacion}
            alElegir={(opcionId) => elegirForma(null, opcionId)}
            etiqueta={t("formaElegida")}
            className="border-t border-linea py-3"
          />
          {pie && (
            <div className="flex justify-end border-t border-linea py-1.5">
              {pie}
            </div>
          )}
        </div>
      </div>

      {motivo && (
        <p className="mx-4.5 mb-4 text-md text-alerta" aria-live="polite">
          {motivo}
        </p>
      )}
      {aviso && (
        <p role="status" className="mx-4.5 mb-4 text-md text-alerta">
          {aviso}
        </p>
      )}
      {debajo}
    </article>
  );
}

type PropsNivel = {
  componentes: Componente[];
  evaluacion: OpcionesEvaluacion | undefined;
  bloqueId: string | null;
  aplicadas: OpcionAplicada[];
  escala: Asignatura["escala"];
  textoHueco: (id: string) => string | null;
  imposible: boolean;
  cambiarNota: (id: string, nota: number | null) => void;
  elegirForma: (bloqueId: string | null, opcionId: string) => void;
  t: Traducir;
  profundidad?: number;
  /** Pesos que fija la forma aplicada más arriba. */
  heredados?: Heredados;
};

/** Un nivel del árbol: cada bloque con su nombre y peso, y una fila por hoja. */
function Nivel({
  componentes,
  evaluacion,
  bloqueId,
  profundidad = 0,
  heredados = new Map(),
  ...comun
}: PropsNivel) {
  const abajo = heredadosBajo(evaluacion, bloqueId, comun.aplicadas, heredados);
  return componentes.map((c) => {
    const peso = pesoEnNivel(
      c,
      evaluacion,
      bloqueId,
      comun.aplicadas,
      heredados,
    );
    const sangria = profundidad > 0 ? "pl-4" : "";
    if ("hijos" in c) {
      return (
        <div key={c.id} className={unir("border-t border-linea py-2", sangria)}>
          <h3 className="mt-2 flex justify-between text-md font-bold">
            {c.nombre}
            <span className="text-sm font-normal text-texto-suave tabular-nums">
              {peso} %
            </span>
          </h3>
          <Nivel
            componentes={c.hijos}
            evaluacion={c.evaluacion}
            bloqueId={c.id}
            profundidad={profundidad + 1}
            heredados={abajo}
            {...comun}
          />
          <FilaBonus
            bonus={c.bonus}
            className="ml-4 border-t border-linea"
            {...comun}
          />
          <SelectorForma
            evaluacion={c.evaluacion}
            alElegir={(opcionId) => comun.elegirForma(c.id, opcionId)}
            etiqueta={comun.t("formaElegidaDe", { bloque: c.nombre })}
            className="pt-2 pl-4"
          />
        </div>
      );
    }
    return (
      <div
        key={c.id}
        className={profundidad > 0 ? "" : "border-t border-linea"}
      >
        <FilaNota
          id={c.id}
          nombre={c.nombre}
          minimo={c.minimo}
          nota={c.nota}
          peso={`${peso} %`}
          className={profundidad > 0 ? "pl-4" : ""}
          {...comun}
        />
        {/* El bonus de una hoja, justo debajo y un poco más adentro. */}
        <FilaBonus
          bonus={c.bonus}
          className={profundidad > 0 ? "pl-8" : "pl-4"}
          {...comun}
        />
      </div>
    );
  });
}

type PropsFila = {
  id: string;
  nombre: string;
  minimo?: number;
  nota: number | null;
  /** Lo que se muestra entre el nombre y la nota: "20 %" o "bonus +10 %". */
  peso: string;
  className?: string;
} & Omit<PropsNivel, "componentes" | "evaluacion" | "bloqueId" | "aplicadas">;

/**
 * La nota del bonus (ADR-0017): una fila más al final del bloque al que
 * multiplica (o bajo su hoja), sin peso. Si no se cumple su condición no se avisa: la nota
 * ya lo muestra.
 */
function FilaBonus({
  bonus,
  className,
  ...comun
}: { bonus: Bonus | undefined; className: string } & Omit<
  PropsFila,
  "id" | "nombre" | "nota" | "peso" | "className"
>) {
  if (!bonus) return null;
  const { elemento, porcentaje } = bonus;
  return (
    <FilaNota
      id={elemento.id}
      nombre={elemento.nombre}
      nota={elemento.nota}
      peso={comun.t("bonusHasta", {
        porcentaje: new Intl.NumberFormat("es-ES").format(porcentaje),
      })}
      className={className}
      {...comun}
    />
  );
}

function FilaNota({
  id,
  nombre,
  minimo,
  nota,
  peso,
  className,
  escala,
  textoHueco,
  imposible,
  cambiarNota,
  t,
}: PropsFila) {
  const idCampo = useId();
  // El texto del campo es del usuario: se guarda tal cual lo escribe ("6," a medias).
  const [texto, setTexto] = useState(
    nota == null ? "" : formatearNota(nota, escala),
  );
  const [invalida, setInvalida] = useState(false);
  // Si la nota cambia desde fuera (otro sitio, issue #10), el texto también;
  // si es la que se está escribiendo aquí, el texto se queda como está.
  const [notaVista, setNotaVista] = useState(nota);
  if (nota !== notaVista) {
    setNotaVista(nota);
    const escrita = leerTexto(texto);
    if (escrita !== nota) {
      setTexto(nota == null ? "" : formatearNota(nota, escala));
      setInvalida(false);
    }
  }
  const recienEnfocado = useRef(false);
  const hueco = nota == null;
  const necesaria = hueco ? textoHueco(id) : null;
  const fmtLimite = (n: number) => new Intl.NumberFormat("es-ES").format(n);

  const alEscribir = (valor: string) => {
    setTexto(valor);
    const limpio = valor.trim().replace(",", ".");
    if (limpio === "") {
      setInvalida(false);
      cambiarNota(id, null);
      return;
    }
    if (/[.]$/.test(limpio)) return; // a medias: "6," todavía no es una nota
    const n = Number(limpio);
    const valida = Number.isFinite(n) && n >= escala.min && n <= escala.max;
    setInvalida(!valida);
    if (valida) cambiarNota(id, n);
  };

  return (
    <div className={unir("py-1", className)}>
      <div className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto_4.5rem] items-center gap-3">
        <label htmlFor={idCampo} className="text-md">
          {nombre}
          {minimo != null && " "}
          {minimo != null && (
            <small className="ml-1 text-xs text-texto-suave">
              {t("minimo", { minimo: fmtLimite(minimo) })}
            </small>
          )}
        </label>
        <span className="text-sm text-texto-suave tabular-nums">{peso}</span>
        <input
          id={idCampo}
          inputMode="decimal"
          autoComplete="off"
          value={texto}
          placeholder={hueco ? (imposible ? "—" : (necesaria ?? "")) : ""}
          aria-invalid={invalida || undefined}
          aria-describedby={
            hueco && necesaria && !imposible
              ? `${idCampo}-necesaria`
              : invalida
                ? `${idCampo}-error`
                : undefined
          }
          onChange={(e) => alEscribir(e.target.value)}
          // Al entrar se selecciona la nota: lo que escribas la sustituye. El clic,
          // al soltarse, colocaría el cursor y quitaría la selección; por eso se
          // ignora el primer mouseup tras enfocar.
          onFocus={(e) => {
            e.currentTarget.select();
            recienEnfocado.current = true;
          }}
          onMouseUp={(e) => {
            if (recienEnfocado.current) e.preventDefault();
            recienEnfocado.current = false;
          }}
          onKeyDown={() => (recienEnfocado.current = false)}
          onBlur={() => (recienEnfocado.current = false)}
          className={unir(
            "h-11 w-18 rounded-control px-2.5 text-right text-base font-semibold tabular-nums",
            "transition-colors duration-(--duracion-rapida) ease-salida",
            hueco
              ? "border-[1.5px] border-dashed border-borde-pendiente bg-pendiente placeholder:font-normal placeholder:text-pendiente-texto placeholder:opacity-100 focus:placeholder:text-transparent"
              : "border border-borde-control bg-panel hover:border-texto",
            hueco && imposible && "border-alerta placeholder:text-alerta",
            invalida && "border-alerta",
          )}
        />
      </div>
      {hueco && necesaria && !imposible && (
        <span id={`${idCampo}-necesaria`} className="sr-only">
          {t("necesitas", { nota: necesaria })}
        </span>
      )}
      {invalida && (
        <p
          id={`${idCampo}-error`}
          className="pb-1 text-right text-sm text-alerta"
        >
          {t("fueraDeEscala", {
            min: fmtLimite(escala.min),
            max: fmtLimite(escala.max),
          })}
        </p>
      )}
    </div>
  );
}

function Flecha({ abierta }: { abierta: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className={unir(
        "size-4 shrink-0 text-texto-suave transition-transform duration-(--duracion-media) ease-salida",
        abierta && "rotate-180",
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
  );
}

/**
 * Solo se explica lo que no se deduce de los números (ADR-0015): un mínimo
 * incumplido, que ya no se puede aprobar o unos pesos que no suman 100.
 */
function explicar(
  resultado: ResultadoAsignatura,
  calculado: Calculado | null,
  nombres: Map<string, string>,
  fmt: (n: number) => string,
  t: Traducir,
): string | null {
  if (!resultado.valida) {
    const error = resultado.errores[0];
    if (!error) return null;
    const suma = new Intl.NumberFormat("es-ES").format(error.suma);
    return error.bloqueId
      ? t("pesosIncompletosBloque", {
          bloque: nombres.get(error.bloqueId) ?? "",
          suma,
        })
      : t("pesosIncompletos", { suma });
  }
  const necesaria = calculado?.notaNecesaria;
  const motivo =
    necesaria?.tipo === "imposible"
      ? necesaria.motivo
      : calculado?.motivos.find((m) => m.tipo === "minimo_incumplido");
  if (!motivo) return null;
  switch (motivo.tipo) {
    case "minimo_incumplido":
      return t("minimoIncumplido", {
        minimo: fmt(motivo.minimo),
        componente: nombres.get(motivo.componenteId) ?? "",
      });
    case "minimo_inalcanzable":
      return t("minimoInalcanzable", {
        minimo: fmt(motivo.minimo),
        componente: nombres.get(motivo.componenteId) ?? "",
      });
    case "objetivo_inalcanzable":
      return t("objetivoInalcanzable", { objetivo: fmt(motivo.objetivo) });
  }
}

/** Desplegable de «la que yo elija»: solo aparece en ese modo. */
function SelectorForma({
  evaluacion,
  alElegir,
  etiqueta,
  className,
}: {
  evaluacion: OpcionesEvaluacion | undefined;
  alElegir: (opcionId: string) => void;
  etiqueta: string;
  className: string;
}) {
  const id = useId();
  if (evaluacion?.modo !== "elegida") return null;
  return (
    <div className={unir("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-md font-semibold">
        {etiqueta}
      </label>
      <select
        id={id}
        value={evaluacion.elegida ?? evaluacion.opciones[0]?.id}
        onChange={(e) => alElegir(e.target.value)}
        className="min-h-11 rounded-control border border-borde-control bg-panel px-3 text-base text-texto transition-colors duration-(--duracion-rapida) ease-salida hover:border-texto"
      >
        {evaluacion.opciones.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nombre}
          </option>
        ))}
      </select>
    </div>
  );
}

/** La nota que dice un texto del campo; undefined si está a medias o no vale. */
function leerTexto(texto: string): number | null | undefined {
  const limpio = texto.trim().replace(",", ".");
  if (limpio === "") return null;
  if (/[.]$/.test(limpio)) return undefined;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : undefined;
}
