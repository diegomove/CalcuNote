"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { medir } from "@/analitica/medir";
import {
  Acciones,
  Boton,
  Campo,
  CampoSelector,
  PanelHoja,
} from "@/components/ui";
import {
  copiarPlantilla,
  retirarPlantilla,
} from "@/server/plantillas/acciones";
import type { MiPlantilla } from "@/server/plantillas/consultas";
import {
  borrarSemestre,
  crearSemestre,
  type EstadoCrearSemestre,
} from "@/server/semestres/acciones";
import type { Semestre } from "@/server/semestres/consultas";

const enlace =
  "inline-flex min-h-11 items-center text-md font-semibold text-enlace underline-offset-4 hover:underline disabled:opacity-50";

/** Las plantillas del usuario, en su cuenta: verlas, actualizarlas y retirarlas (issue #20). */
export function MisPlantillas({
  plantillas,
  semestres,
}: {
  plantillas: MiPlantilla[];
  semestres: Semestre[];
}) {
  const t = useTranslations("MisPlantillas");
  return (
    <section aria-labelledby="mis-plantillas" className="mt-10">
      <h2 id="mis-plantillas" className="mb-3 text-lg font-bold">
        {t("titulo")}
      </h2>
      <ul className="border-t border-linea">
        {plantillas.map((p) => (
          <Fila key={p.id} plantilla={p} semestres={semestres} />
        ))}
      </ul>
    </section>
  );
}

function Fila({
  plantilla: p,
  semestres,
}: {
  plantilla: MiPlantilla;
  semestres: Semestre[];
}) {
  const t = useTranslations("MisPlantillas");
  const tp = useTranslations("Publicar");
  const ta = useTranslations("AnadirAsignatura");
  const [fallo, setFallo] = useState(false);
  const [cambiando, empezar] = useTransition();
  const [eligiendo, setEligiendo] = useState(false);

  return (
    <li className="border-b border-linea py-3">
      <p className="text-base font-semibold break-words">
        {p.retirada || p.moderada ? (
          p.asignatura
        ) : (
          <Link
            href={`/plantillas/${p.id}`}
            className="underline-offset-4 hover:underline"
          >
            {p.asignatura}
          </Link>
        )}
        {(p.retirada || p.moderada) && (
          <>
            {" "}
            <span className="inline-block rounded-control border border-borde-control px-1.5 align-middle text-xs font-normal text-texto-suave">
              {t(p.moderada ? "moderada" : "retirada")}
            </span>
          </>
        )}
      </p>
      <p className="text-sm break-words text-texto-suave">
        {p.grado}, {p.universidad}
        <br />
        {[
          p.curso,
          tp("version", { version: p.version }),
          p.usos > 0 && ta("usos", { n: p.usos }),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {/* Si la retiró un moderador, no hay nada que hacer con ella. */}
      {!p.moderada && (
        <div className="flex flex-wrap gap-x-5">
          {p.origen ? (
            // Se actualiza desde la asignatura de la que salió, en su editor.
            <Link
              href={`/semestres/${p.origen.semestreId}?editar=${p.origen.asignaturaId}&plantilla=${p.id}`}
              aria-label={t("actualizarDe", { asignatura: p.asignatura })}
              className={enlace}
            >
              {t("actualizar")}
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => setEligiendo(true)}
              aria-label={t("actualizarDe", { asignatura: p.asignatura })}
              className={enlace}
            >
              {t("actualizar")}
            </button>
          )}
          {/* Sin confirmar: se deshace en el mismo sitio. */}
          <button
            type="button"
            disabled={cambiando}
            onClick={() => {
              setFallo(false);
              empezar(async () => {
                const { ok } = await retirarPlantilla(p.id, !p.retirada).catch(
                  () => ({ ok: false }),
                );
                setFallo(!ok);
              });
            }}
            aria-label={t(p.retirada ? "publicarDe" : "retirarDe", {
              asignatura: p.asignatura,
            })}
            className={enlace}
          >
            {t(p.retirada ? "publicar" : "retirar")}
          </button>
        </div>
      )}
      {fallo && (
        <p role="alert" className="text-md text-alerta">
          {t("errorRetirar")}
        </p>
      )}
      <PanelHoja
        abierto={eligiendo}
        alCerrar={() => setEligiendo(false)}
        titulo={t("actualizarDe", { asignatura: p.asignatura })}
      >
        <ElegirSemestre
          plantillaId={p.id}
          semestres={semestres}
          alCerrar={() => setEligiendo(false)}
        />
      </PanelHoja>
    </li>
  );
}

/** La opción de crear el semestre ahí mismo, en vez de elegir uno. */
const NUEVO = "nuevo";

/** Sin la asignatura original, se parte de una copia de la plantilla. */
function ElegirSemestre({
  plantillaId,
  semestres,
  alCerrar,
}: {
  plantillaId: string;
  semestres: Semestre[];
  alCerrar: () => void;
}) {
  const t = useTranslations("MisPlantillas");
  const ts = useTranslations("Semestres");
  const router = useRouter();
  // El último, si lo hay: lo normal es estar cursándolo.
  const [semestre, setSemestre] = useState(semestres.at(-1)?.id ?? NUEVO);
  const [errores, setErrores] = useState<EstadoCrearSemestre["errores"]>();
  const [anadiendo, empezar] = useTransition();
  const nuevo = semestre === NUEVO;

  /** Crea el semestre si hace falta, y la copia en él. */
  async function anadir(formulario: FormData) {
    let destino = semestre;
    if (nuevo) {
      const creado = await crearSemestre({ creados: 0 }, formulario);
      if (!creado.id) return setErrores(creado.errores ?? {});
      destino = creado.id;
      medir({ nombre: "semestre_creado" });
    }
    const copia = await copiarPlantilla(plantillaId, destino).catch(
      () => ({ ok: false }) as const,
    );
    if (copia.ok) {
      medir({ nombre: "plantilla_copiada" });
      return router.push(
        `/semestres/${destino}?editar=${copia.id}&plantilla=${plantillaId}`,
      );
    }
    // Un semestre vacío que nadie ha pedido no se queda.
    if (nuevo) await borrarSemestre(destino);
    setErrores({ general: "guardar" });
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const formulario = new FormData(e.currentTarget);
        setErrores(undefined);
        empezar(() =>
          anadir(formulario).catch(() => setErrores({ general: "guardar" })),
        );
      }}
    >
      <p className="text-md">{t("sinAsignatura")}</p>
      <CampoSelector
        id="semestre-de-la-copia"
        etiqueta={t("semestre")}
        value={semestre}
        onChange={(e) => {
          setSemestre(e.target.value);
          setErrores(undefined);
        }}
        opciones={[
          { valor: NUEVO, texto: ts("nuevo") },
          ...semestres.map((s) => ({
            valor: s.id,
            texto: [s.nombre, s.cursoAcademico].filter(Boolean).join(" · "),
          })),
        ]}
      />
      {nuevo && (
        <>
          <Campo
            id="semestre-nuevo-nombre"
            name="nombre"
            etiqueta={t("nombreSemestre")}
            error={errores?.nombre && ts("errores.nombre")}
            autoComplete="off"
            maxLength={80}
            required
          />
          <Campo
            id="semestre-nuevo-curso"
            name="cursoAcademico"
            etiqueta={ts("curso")}
            ayuda={ts("cursoAyuda")}
            error={errores?.cursoAcademico && ts("errores.cursoAcademico")}
            autoComplete="off"
          />
        </>
      )}
      {errores?.general && (
        <p role="alert" className="text-md text-alerta">
          {t("error")}
        </p>
      )}
      <Acciones>
        <Boton variante="secundario" onClick={alCerrar}>
          {t("cancelar")}
        </Boton>
        <Boton type="submit" disabled={anadiendo}>
          {anadiendo ? t("anadiendo") : t("anadir")}
        </Boton>
      </Acciones>
    </form>
  );
}
