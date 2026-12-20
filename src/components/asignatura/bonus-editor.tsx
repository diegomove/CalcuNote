"use client";

import { useTranslations } from "next-intl";

import { Boton, Campo, unir } from "@/components/ui";

import type { BonusBorrador, CondicionBonusBorrador } from "./bonus-borrador";
import type { CodigoError, ErroresBorrador, FilaBorrador } from "./borrador";
import { BotonQuitar, entrada } from "./formas-editor";

type Props = {
  bonus: BonusBorrador | undefined;
  filas: FilaBorrador[];
  errores: ErroresBorrador;
  mensaje: (codigo: CodigoError | undefined) => string | undefined;
  alAnadir: () => void;
  alQuitar: () => void;
  alCambiar: (
    campos: Partial<Pick<BonusBorrador, "nombre" | "porcentaje" | "destinoId">>,
  ) => void;
  alAnadirCondicion: () => void;
  alCambiarCondicion: (
    id: string,
    campos: Partial<Omit<CondicionBonusBorrador, "id">>,
  ) => void;
  alQuitarCondicion: (id: string) => void;
};

/**
 * El bonus en las opciones avanzadas (ADR-0017): una nota que multiplica la
 * nota final o la de un bloque, con condiciones opcionales.
 */
export function EditorBonus({
  bonus,
  filas,
  errores,
  mensaje,
  alAnadir,
  alQuitar,
  alCambiar,
  alAnadirCondicion,
  alCambiarCondicion,
  alQuitarCondicion,
}: Props) {
  const t = useTranslations("Editor.bonus");

  if (!bonus) {
    return (
      <Boton variante="anadir" className="mt-4 self-start" onClick={alAnadir}>
        {t("anadir")}
      </Boton>
    );
  }

  const nombreDe = (f: FilaBorrador, i: number) =>
    f.nombre.trim() ||
    t(f.hijos ? "bloqueSinNombre" : "elementoSinNombre", { n: i + 1 });
  // Lo que puede multiplicar: cualquier bloque u hoja.
  const destinos = filas.flatMap((f, i) => [
    { id: f.id, nombre: nombreDe(f, i) },
    ...(f.hijos ?? []).map((h, j) => ({
      id: h.id,
      nombre: t("enBloque", {
        elemento: nombreDe(h, j),
        bloque: nombreDe(f, i),
      }),
    })),
  ]);
  // Las condiciones miran el destino sin bonus o algo de dentro (en una
  // hoja, nada más).
  const buscar = (fs: FilaBorrador[]): FilaBorrador | undefined =>
    fs.find((f) => f.id === bonus.destinoId) ??
    fs.flatMap((f) => f.hijos ?? []).find((f) => f.id === bonus.destinoId);
  const dentro =
    bonus.destinoId === null ? filas : (buscar(filas)?.hijos ?? []);
  const opciones = [
    { id: "", nombre: t("sinBonus") },
    ...dentro.flatMap((f, i) => [
      { id: f.id, nombre: nombreDe(f, i) },
      ...(f.hijos ?? []).map((h, j) => ({
        id: h.id,
        nombre: t("enBloque", {
          elemento: nombreDe(h, j),
          bloque: nombreDe(f, i),
        }),
      })),
    ]),
  ];

  return (
    <section
      aria-labelledby="bonus-titulo"
      className="mt-6 flex flex-col gap-5 border-t border-linea pt-6"
    >
      <h3 id="bonus-titulo" className="text-md font-bold">
        {t("titulo")}
      </h3>
      <Campo
        id="bonus-nombre"
        etiqueta={t("nombre")}
        value={bonus.nombre}
        onChange={(e) => alCambiar({ nombre: e.target.value })}
        error={mensaje(errores["bonus.nombre"])}
        autoComplete="off"
        maxLength={120}
      />
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="bonus-bloque"
            className="text-md font-semibold text-texto"
          >
            {t("multiplica")}
          </label>
          <select
            id="bonus-bloque"
            value={bonus.destinoId ?? ""}
            onChange={(e) => alCambiar({ destinoId: e.target.value || null })}
            className={entrada(false)}
          >
            <option value="">{t("notaFinal")}</option>
            {destinos.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nombre}
              </option>
            ))}
          </select>
        </div>
        <Campo
          id="bonus-porcentaje"
          etiqueta={t("porcentaje")}
          value={bonus.porcentaje}
          onChange={(e) => alCambiar({ porcentaje: e.target.value })}
          error={mensaje(errores["bonus.porcentaje"])}
          inputMode="decimal"
          autoComplete="off"
        />
      </div>
      <p className="-mt-3 text-sm text-texto-suave">{t("ayuda")}</p>

      <div className="flex flex-col gap-2">
        <h4 className="text-sm font-semibold">{t("soloSi")}</h4>
        {bonus.condiciones.map((c, k) => {
          const error = mensaje(errores[`bonus.condicion.${c.id}`]);
          return (
            <div
              key={c.id}
              role="group"
              aria-label={t("condicion", { n: k + 1 })}
              className="flex flex-col gap-1"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_1.5rem_5.5rem_2.75rem] items-center gap-2">
                <select
                  aria-label={t("condicionElemento")}
                  value={c.componenteId ?? ""}
                  onChange={(e) =>
                    alCambiarCondicion(c.id, {
                      componenteId: e.target.value || null,
                    })
                  }
                  className={entrada(false)}
                >
                  {opciones.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.nombre}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true" className="text-center text-lg">
                  ≥
                </span>
                <input
                  aria-label={t("condicionNota")}
                  value={c.nota}
                  onChange={(e) =>
                    alCambiarCondicion(c.id, { nota: e.target.value })
                  }
                  inputMode="decimal"
                  autoComplete="off"
                  aria-invalid={error ? true : undefined}
                  aria-describedby={
                    error ? `bonus-condicion-${c.id}-error` : undefined
                  }
                  className={unir(entrada(!!error), "text-right tabular-nums")}
                />
                <BotonQuitar
                  etiqueta={t("quitarCondicion", { n: k + 1 })}
                  alPulsar={() => alQuitarCondicion(c.id)}
                />
              </div>
              {error && (
                <p
                  id={`bonus-condicion-${c.id}-error`}
                  className="text-sm text-alerta"
                >
                  {error}
                </p>
              )}
            </div>
          );
        })}
        <p className="text-sm text-texto-suave">
          {bonus.condiciones.length === 0
            ? t("siempre")
            : t("condicionesAyuda")}
        </p>
        <Boton
          variante="anadir"
          className="self-start"
          onClick={alAnadirCondicion}
        >
          {t("anadirCondicion")}
        </Boton>
      </div>

      <Boton variante="secundario" className="self-start" onClick={alQuitar}>
        {t("quitar")}
      </Boton>
    </section>
  );
}
