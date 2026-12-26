"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";

import { Boton, Campo } from "@/components/ui";
import { crearEntrada, type ResultadoCrear } from "@/server/catalogo/acciones";
import type { Entrada } from "@/server/catalogo/consultas";

import { ListaCatalogo } from "./lista";

/** Lo que se espera desde la última tecla antes de buscar parecidas. */
const ESPERA_MS = 250;

/** Qué se añade y dónde: una universidad, o algo dentro de otra entrada. */
export type Destino =
  | { tipo: "universidad" }
  | { tipo: "grado"; universidad: string }
  | { tipo: "asignatura"; grado: string };

type Error = Extract<ResultadoCrear, { ok: false }>["error"];

/**
 * Añadir al catálogo lo que falta (issue #17). Mientras se escribe se
 * enseñan las entradas parecidas, y no se puede añadir hasta haberlas visto:
 * elegir una evita el duplicado.
 */
export function Anadir({
  destino,
  nombreInicial,
  codigoInicial = "",
  conCuenta,
  alElegir,
  alCrear,
}: {
  destino: Destino;
  nombreInicial: string;
  codigoInicial?: string;
  conCuenta: boolean;
  /** Una que ya existía. */
  alElegir: (id: string, nombre: string) => void;
  alCrear: (id: string, nombre: string) => void;
}) {
  const t = useTranslations("Catalogo");
  const [nombre, setNombre] = useState(nombreInicial);
  const [codigo, setCodigo] = useState(codigoInicial);
  const [error, setError] = useState<Error>();
  const [enviando, enviar] = useTransition();
  const [vistas, setVistas] = useState<{ ruta: string; lista: Entrada[] }>();

  const { tipo, ...padre } = destino;
  const hayTexto = nombre.trim() !== "" || codigo.trim() !== "";
  const ruta = `/api/catalogo/parecidas?${new URLSearchParams({
    ...padre,
    nombre: nombre.trim(),
    codigo: codigo.trim(),
  })}`;

  useEffect(() => {
    if (!conCuenta || !hayTexto) return;
    const control = new AbortController();
    const temporizador = setTimeout(async () => {
      let lista: Entrada[] = [];
      try {
        const respuesta = await fetch(ruta, { signal: control.signal });
        if (respuesta.ok) lista = await respuesta.json();
      } catch {
        // Sin sugerencias también se puede añadir: no bloquea.
      }
      if (!control.signal.aborted) setVistas({ ruta, lista });
    }, ESPERA_MS);
    return () => {
      clearTimeout(temporizador);
      control.abort();
    };
  }, [ruta, hayTexto, conCuenta]);

  if (!conCuenta || error === "cuenta")
    return (
      <div className="flex flex-col items-start gap-2">
        <h3 className="text-lg font-bold">{t(`anadir.${tipo}`)}</h3>
        <p className="text-md text-texto-suave">{t("anadir.sinCuenta")}</p>
        <Link
          href="/cuenta"
          className="inline-flex min-h-11 items-center text-md font-semibold text-enlace underline-offset-4 hover:underline"
        >
          {t("anadir.entrar")}
        </Link>
      </div>
    );

  const parecidas = hayTexto ? (vistas?.lista ?? []) : [];
  const alDia = vistas?.ruta === ruta;
  return (
    <form
      className="flex flex-col gap-4 px-1.5 pb-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!alDia || enviando) return;
        enviar(async () => {
          const resultado = await crearEntrada(
            destino.tipo === "asignatura"
              ? { ...destino, nombre, codigo }
              : { ...destino, nombre },
          ).catch((): ResultadoCrear => ({ ok: false, error: "guardar" }));
          if (resultado.ok) alCrear(resultado.id, nombre.trim());
          else setError(resultado.error);
        });
      }}
    >
      <h3 className="text-lg font-bold">{t(`anadir.${tipo}`)}</h3>
      <Campo
        id="anadir-nombre"
        etiqueta={t("anadir.nombre")}
        ayuda={t(`anadir.ayuda.${tipo}`)}
        error={
          error === "nombre" || error === "existe"
            ? t(`errores.${error}`)
            : undefined
        }
        value={nombre}
        onChange={(e) => {
          setNombre(e.target.value);
          setError(undefined);
        }}
        maxLength={tipo === "asignatura" ? 120 : 200}
        autoComplete="off"
        autoFocus
        required
      />
      {tipo === "asignatura" && (
        <Campo
          id="anadir-codigo"
          etiqueta={t("anadir.codigo")}
          ayuda={t("anadir.codigoAyuda")}
          error={error === "codigo" ? t("errores.codigo") : undefined}
          value={codigo}
          onChange={(e) => {
            setCodigo(e.target.value);
            setError(undefined);
          }}
          maxLength={20}
          autoComplete="off"
        />
      )}
      {parecidas.length > 0 && (
        <section aria-label={t("anadir.parecidas")}>
          <h4 className="mb-2 text-md font-bold">{t("anadir.parecidas")}</h4>
          <ListaCatalogo entradas={parecidas} alElegir={alElegir} />
        </section>
      )}
      <p role="status" className="sr-only">
        {parecidas.length > 0 &&
          t("anadir.hayParecidas", { cuantas: parecidas.length })}
      </p>
      {(error === "limite" || error === "guardar") && (
        <p role="alert" className="text-md text-alerta">
          {t(`errores.${error}`)}
        </p>
      )}
      <Boton
        type="submit"
        disabled={!alDia || !nombre.trim() || enviando}
        className="sm:self-start"
      >
        {enviando
          ? t("anadir.anadiendo")
          : parecidas.length > 0
            ? t("anadir.ninguna")
            : t("anadir.boton")}
      </Boton>
    </form>
  );
}
