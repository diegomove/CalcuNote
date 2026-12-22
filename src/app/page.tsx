import { getTranslations } from "next-intl/server";
import Link from "next/link";

import { ListaSemestres } from "@/components/semestres/lista-semestres";
import { NuevoSemestre } from "@/components/semestres/formulario-semestre";
import { EnlaceBoton } from "@/components/ui";
import { carreraActual } from "@/domain";
import {
  leerCarreraConsultada,
  listarCarreras,
  listarSemestres,
  sinAprobarPorCarrera,
} from "@/server/semestres/consultas";
import { aliasParaCabecera } from "@/server/cuenta/consultas";

/**
 * Inicio: los semestres del usuario y el botón para crear otro. Con más de
 * una carrera (issue #47), los semestres van agrupados por carrera; con una
 * sola, la carrera no se ve. La carrera actual (la última consultada en «Mi
 * carrera») va primero; las demás, por orden de creación.
 */
export default async function Inicio() {
  const t = await getTranslations("Semestres");
  const tc = await getTranslations("Cuenta");
  const [semestres, carreras, consultada, paraTraer, cabecera] =
    await Promise.all([
      listarSemestres(),
      listarCarreras(),
      leerCarreraConsultada(),
      sinAprobarPorCarrera(),
      aliasParaCabecera(),
    ]);
  const actual = carreraActual(carreras, semestres, consultada);
  const ordenadas = actual
    ? [actual, ...carreras.filter((c) => c !== actual)]
    : carreras;
  const varias = carreras.length > 1;
  const opciones = varias
    ? carreras.map((c) => ({ id: c.id, nombre: c.nombre }))
    : [];

  const lista = (de: typeof semestres, nombre: string) => (
    <ListaSemestres semestres={de} carreras={opciones} etiqueta={nombre} />
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-4 pt-8 pb-16 sm:px-8 sm:pt-12">
      <div className="flex items-start justify-between gap-4">
        <h1 className="text-xl font-bold tracking-tight">{t("titulo")}</h1>
        {/* La cuenta (issue #13): «Entrar», o el alias si ya la tiene. */}
        <Link
          href="/cuenta"
          className="-mt-2.5 inline-flex min-h-11 max-w-[45%] items-center text-md text-enlace underline-offset-4 hover:underline"
        >
          <span className="truncate">
            {cabecera.conCuenta
              ? (cabecera.alias ?? tc("titulo"))
              : tc("entrar")}
          </span>
        </Link>
      </div>

      {varias ? (
        ordenadas.map((c) => {
          const suyos = semestres.filter((s) => s.carreraId === c.id);
          return (
            <section key={c.id} aria-label={c.nombre} className="mt-8">
              <h2 className="mb-3 text-lg font-bold">{c.nombre}</h2>
              {suyos.length > 0 ? (
                lista(suyos, c.nombre)
              ) : (
                <p className="text-md text-texto-suave">{t("carreraVacia")}</p>
              )}
            </section>
          );
        })
      ) : semestres.length === 0 ? (
        <p className="mt-2 text-md text-texto-suave">{t("vacio")}</p>
      ) : (
        <div className="mt-6">{lista(semestres, t("titulo"))}</div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <NuevoSemestre
          carreras={opciones}
          carreraPorDefecto={actual?.id}
          paraTraer={paraTraer}
        />
        {semestres.length > 0 && (
          <EnlaceBoton href="/carrera">{t("carrera")}</EnlaceBoton>
        )}
      </div>
    </main>
  );
}
