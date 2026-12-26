import { useTranslations } from "next-intl";

import {
  heredadosBajo,
  nombresPorId,
  pesoEnNivel,
  type Heredados,
} from "@/components/asignatura/arbol";
import { unir } from "@/components/ui/unir";
import type {
  Asignatura,
  Bonus,
  Componente,
  OpcionAplicada,
  OpcionesEvaluacion,
} from "@/domain";

const numero = (n: number) => new Intl.NumberFormat("es-ES").format(n);
const lista = (textos: string[]) =>
  new Intl.ListFormat("es", { type: "conjunction" }).format(textos);

/** Mínimos que fija una forma de evaluar de más arriba; null = sin mínimo. */
type Minimos = ReadonlyMap<string, number | null>;

type PropsNivel = {
  componentes: Componente[];
  evaluacion: OpcionesEvaluacion | undefined;
  bloqueId: string | null;
  heredados: Heredados;
  minimos: Minimos;
  nombres: Map<string, string>;
};

/**
 * Cómo se evalúa una plantilla, para leerlo (issue #18). A diferencia del
 * panel, que solo enseña la forma de evaluar que cuenta, aquí salen todas.
 */
export function EstructuraPlantilla({
  asignatura,
}: {
  asignatura: Asignatura;
}) {
  const nombres = nombresPorId(asignatura);
  return (
    <div>
      <Nivel
        componentes={asignatura.componentes}
        evaluacion={asignatura.evaluacion}
        bloqueId={null}
        heredados={new Map()}
        minimos={new Map()}
        nombres={nombres}
      />
      {asignatura.bonus && (
        <ul>
          <FilaBonus bonus={asignatura.bonus} nombres={nombres} />
        </ul>
      )}
    </div>
  );
}

/** La escala de la plantilla y su tope, si lo tiene. */
export function EscalaPlantilla({ asignatura }: { asignatura: Asignatura }) {
  const t = useTranslations("Plantilla");
  const { escala, tope } = asignatura;
  return (
    <>
      <p className="text-md">
        {t("escalaTexto", {
          min: numero(escala.min),
          max: numero(escala.max),
          aprobado: numero(escala.aprobado),
        })}
      </p>
      {tope !== undefined && (
        <p className="text-md">{t("tope", { tope: numero(tope) })}</p>
      )}
    </>
  );
}

/** Un nivel del árbol. Con varias formas de evaluar, una lista por forma. */
function Nivel({ evaluacion, bloqueId, minimos, ...props }: PropsNivel) {
  const t = useTranslations("Plantilla");
  if (!evaluacion)
    return (
      <Lista
        {...props}
        evaluacion={undefined}
        bloqueId={bloqueId}
        minimos={minimos}
        aplicadas={[]}
      />
    );
  const { opciones, modo } = evaluacion;
  return (
    <div className="flex flex-col gap-4 pb-2">
      {opciones.length > 1 && (
        <p className="text-md text-texto-suave">{t(`modos.${modo}`)}</p>
      )}
      {opciones.map((o) => {
        // «En orden», los mínimos de todas menos la última son condiciones:
        // van en el título de la forma, y no se repiten en su lista.
        const condicional = modo === "en_orden" && o !== opciones.at(-1);
        const fijados = Object.entries(o.minimos ?? {});
        const condiciones = condicional
          ? fijados.flatMap(([id, minimo]) =>
              minimo === null
                ? []
                : [
                    t("condicion", {
                      elemento: props.nombres.get(id) ?? "",
                      nota: numero(minimo),
                    }),
                  ],
            )
          : [];
        return (
          <section key={o.id}>
            <h3 className="mb-1 text-md font-bold break-words">
              {condiciones.length > 0
                ? t("formaSi", {
                    forma: o.nombre,
                    condiciones: lista(condiciones),
                  })
                : o.nombre}
            </h3>
            <Lista
              {...props}
              evaluacion={evaluacion}
              bloqueId={bloqueId}
              minimos={
                new Map([
                  ...minimos,
                  ...fijados.map(([id, m]): [string, number | null] => [
                    id,
                    condicional ? null : m,
                  ]),
                ])
              }
              aplicadas={[{ bloqueId, opcionId: o.id }]}
            />
          </section>
        );
      })}
    </div>
  );
}

function Lista({
  componentes,
  evaluacion,
  bloqueId,
  aplicadas,
  heredados,
  minimos,
  nombres,
}: PropsNivel & { aplicadas: OpcionAplicada[] }) {
  const t = useTranslations("Plantilla");
  const abajo = heredadosBajo(evaluacion, bloqueId, aplicadas, heredados);
  return (
    <ul>
      {componentes.map((c) => {
        const peso = pesoEnNivel(c, evaluacion, bloqueId, aplicadas, heredados);
        // Lo que no cuenta en esta forma de evaluar no se enseña.
        if (evaluacion && peso === 0) return null;
        const fijado = minimos.get(c.id);
        const minimo = fijado === undefined ? c.minimo : fijado;
        const bloque = "hijos" in c;
        return (
          <li key={c.id} className="border-t border-linea">
            <div className="flex min-h-11 items-center justify-between gap-4 py-2">
              <span
                className={unir(
                  "min-w-0 text-md break-words",
                  bloque && "font-bold",
                )}
              >
                {c.nombre}
                {minimo != null && (
                  <small className="ml-2 text-xs font-normal text-texto-suave">
                    {t("minimo", { minimo: numero(minimo) })}
                  </small>
                )}
              </span>
              <span className="shrink-0 text-md tabular-nums">
                {numero(peso)} %
              </span>
            </div>
            {bloque && (
              <div className="pl-4">
                <Nivel
                  componentes={c.hijos}
                  evaluacion={c.evaluacion}
                  bloqueId={c.id}
                  heredados={abajo}
                  minimos={minimos}
                  nombres={nombres}
                />
              </div>
            )}
            {c.bonus && (
              <ul className="pl-4">
                <FilaBonus
                  bonus={c.bonus}
                  nombres={nombres}
                  propio={c.nombre}
                />
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function FilaBonus({
  bonus,
  nombres,
  propio,
}: {
  bonus: Bonus;
  nombres: Map<string, string>;
  /** El nombre de lo que multiplica, para las condiciones sobre sí mismo. */
  propio?: string;
}) {
  const t = useTranslations("Plantilla");
  const porcentaje = numero(bonus.porcentaje);
  const condiciones = bonus.condicion?.todas.map(({ componenteId, minimo }) =>
    t("condicion", {
      elemento:
        (componenteId === null ? propio : nombres.get(componenteId)) ??
        t("notaFinal"),
      nota: numero(minimo),
    }),
  );
  return (
    <li className="flex min-h-11 items-center justify-between gap-4 border-t border-linea py-2 text-md">
      <span className="flex min-w-0 flex-col break-words">
        {bonus.elemento.nombre}
        {condiciones && (
          <small className="text-xs text-texto-suave">
            {t("bonusSi", { condiciones: lista(condiciones) })}
          </small>
        )}
      </span>
      <span className="shrink-0 text-sm text-texto-suave">
        {t("bonus", { porcentaje })}
      </span>
    </li>
  );
}
