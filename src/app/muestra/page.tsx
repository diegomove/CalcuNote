import type { Metadata } from "next";
import { useTranslations } from "next-intl";

import {
  Aviso,
  BarraApilada,
  Boton,
  Campo,
  Chip,
  ChipEstado,
  Nota,
  Tarjeta,
} from "@/components/ui";

export const metadata: Metadata = {
  title: "Cobalto · CalcuNote",
  robots: { index: false },
};

const colores = [
  ["fondo", "bg-fondo"],
  ["superficie-suave", "bg-superficie-suave"],
  ["texto", "bg-texto"],
  ["texto-suave", "bg-texto-suave"],
  ["borde-control", "bg-borde-control"],
  ["accion", "bg-accion"],
  ["aviso-fondo", "bg-aviso-fondo"],
  ["barra-2", "bg-barra-2"],
  ["aprobado-texto", "bg-aprobado-texto"],
  ["riesgo-texto", "bg-riesgo-texto"],
  ["suspenso-texto", "bg-suspenso-texto"],
] as const;

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-5 border-t border-borde py-10">
      <h2 className="text-2xl font-bold">{titulo}</h2>
      {children}
    </section>
  );
}

function Fila({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-texto-suave">{titulo}</h3>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

export default function Muestra() {
  const t = useTranslations("Muestra");

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-3 pb-10">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {t("titulo")}
        </h1>
        <p className="max-w-prose text-lg text-texto-suave">{t("intro")}</p>
      </header>

      <Seccion titulo={t("ejemplo")}>
        <Tarjeta className="max-w-md">
          <p className="text-sm font-semibold text-accion">{t("volver")}</p>
          <h3 className="mt-2 text-3xl font-extrabold tracking-tight">
            {t("asignatura")}
          </h3>
          <p className="text-texto-suave">{t("meta")}</p>

          <div className="mt-4 flex items-end justify-between gap-3">
            <p className="flex flex-col">
              <span className="sr-only">{t("notaEtiqueta")}</span>
              <Nota className="text-nota font-semibold tracking-tighter">
                {t("nota")}
              </Nota>
            </p>
            <p className="text-right text-sm text-texto-suave">
              {t("evaluado")}
            </p>
          </div>

          <BarraApilada
            className="mt-3"
            minimo={0}
            maximo={10}
            aprobado={5}
            descripcion={t("barraDescripcion")}
            etiquetaPendiente={t("pendiente")}
            segmentos={[
              {
                id: "teoria",
                etiqueta: t("teoria"),
                valor: 1.68,
                textoValor: "1,68",
              },
              {
                id: "practicas",
                etiqueta: t("practicas"),
                valor: 2.4,
                textoValor: "2,40",
              },
            ]}
          />

          <Aviso className="mt-5">{t("falta")}</Aviso>

          <ul className="mt-5 flex flex-col gap-4">
            <li>
              <div className="flex items-center justify-between text-lg font-bold">
                <span className="flex items-center gap-2">
                  {t("teoria")} <Chip variante="peso">60 %</Chip>
                </span>
                <Nota>2,80</Nota>
              </div>
              <ul className="mt-1 ml-0.5 border-l-[3px] border-borde pl-3.5 text-texto-suave">
                <li className="flex items-center justify-between py-1">
                  {t("parcial")}
                  <Nota className="text-texto">7,0</Nota>
                </li>
                <li className="flex items-center justify-between py-1">
                  {t("final")}
                  <Chip variante="hueco">
                    <Nota>4,0</Nota>
                  </Chip>
                </li>
              </ul>
            </li>
            <li className="flex items-center justify-between text-lg font-bold">
              <span className="flex items-center gap-2">
                {t("practicas")} <Chip variante="peso">30 %</Chip>
              </span>
              <Nota>8,0</Nota>
            </li>
            <li className="flex items-center justify-between text-lg font-bold">
              <span className="flex items-center gap-2">
                {t("participacion")} <Chip variante="peso">10 %</Chip>
              </span>
              <Chip variante="hueco">{t("cualquiera")}</Chip>
            </li>
          </ul>

          <Boton variante="secundario" className="mt-6 w-full">
            {t("editar")}
          </Boton>
        </Tarjeta>
      </Seccion>

      <Seccion titulo={t("tipografia")}>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-texto-suave">{t("tipoSans")}</p>
          <p className="text-3xl font-extrabold tracking-tight">
            {t("asignatura")}
          </p>
          <p className="text-xl font-semibold">{t("pangrama")}</p>
          <p className="max-w-prose">{t("pangrama")}</p>
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-texto-suave">{t("tipoMono")}</p>
          <p>
            <Nota className="text-nota font-semibold tracking-tighter">
              4,08
            </Nota>
          </p>
          <p className="flex flex-wrap gap-x-4 text-lg">
            {["0123456789", "7,25", "11,40", "9,18"].map((n) => (
              <Nota key={n}>{n}</Nota>
            ))}
          </p>
        </div>
      </Seccion>

      <Seccion titulo={t("color")}>
        <p className="text-texto-suave">{t("colorNota")}</p>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {colores.map(([nombre, clase]) => (
            <li key={nombre} className="flex items-center gap-3">
              <span
                className={`size-11 shrink-0 rounded-control border border-borde ${clase}`}
              />
              <code className="font-mono text-sm">--{nombre}</code>
            </li>
          ))}
        </ul>
      </Seccion>

      <Seccion titulo={t("componentes")}>
        <Fila titulo={t("botones")}>
          <Boton>{t("botonPrimario")}</Boton>
          <Boton variante="secundario">{t("botonSecundario")}</Boton>
          <Boton variante="fantasma">{t("botonFantasma")}</Boton>
          <Boton disabled>{t("botonDesactivado")}</Boton>
        </Fila>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-texto-suave">
            {t("campos")}
          </h3>
          <div className="grid gap-5 sm:grid-cols-2">
            <Campo
              id="muestra-nota"
              etiqueta={t("campoNota")}
              ayuda={t("campoNotaAyuda")}
              defaultValue="7,0"
              numerico
            />
            <Campo
              id="muestra-peso"
              etiqueta={t("campoPeso")}
              error={t("campoPesoError")}
              defaultValue="30"
              numerico
            />
          </div>
        </div>

        <Fila titulo={t("chips")}>
          <Chip variante="peso">{t("chipPeso")}</Chip>
          <Chip>{t("chipNeutro")}</Chip>
          <Chip variante="hueco">
            <Nota>{t("chipHueco")}</Nota>
          </Chip>
          <ChipEstado estado="aprobado">{t("estadoAprobado")}</ChipEstado>
          <ChipEstado estado="riesgo">{t("estadoRiesgo")}</ChipEstado>
          <ChipEstado estado="suspenso">{t("estadoSuspenso")}</ChipEstado>
        </Fila>

        <div className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold text-texto-suave">
            {t("avisos")}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Aviso>{t("avisoInfo")}</Aviso>
            <Aviso tono="aprobado">{t("avisoAprobado")}</Aviso>
            <Aviso tono="riesgo">{t("avisoRiesgo")}</Aviso>
            <Aviso tono="suspenso">{t("avisoSuspenso")}</Aviso>
          </div>
        </div>
      </Seccion>
    </main>
  );
}
