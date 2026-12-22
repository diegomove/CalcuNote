"use client";

import { useTranslations } from "next-intl";
import { useActionState, useId, useState, useTransition } from "react";

import { Acciones, Boton, BotonLapiz, Campo, PanelHoja } from "@/components/ui";
import {
  cerrarSesion,
  continuarConGoogle,
  guardarAlias,
  resolverTraspaso,
  type EstadoAlias,
} from "@/server/cuenta/acciones";

/** «Continuar con Google»: enlaza Google a la cuenta anónima, o entra. */
export function BotonGoogle() {
  const t = useTranslations("Cuenta");
  const [yendo, empezar] = useTransition();
  const [fallo, setFallo] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <Boton
        className="self-start"
        disabled={yendo}
        onClick={() =>
          empezar(async () => {
            // Si va bien, lleva a Google y no vuelve aquí.
            const r = await continuarConGoogle();
            setFallo(!r.ok);
          })
        }
      >
        {yendo ? t("yendo") : t("continuarGoogle")}
      </Boton>
      {fallo && (
        <p role="alert" className="text-md text-alerta">
          {t("errorGoogle")}
        </p>
      )}
    </div>
  );
}

/** Cerrar sesión en este navegador. */
export function BotonCerrarSesion() {
  const t = useTranslations("Cuenta");
  const [cerrando, empezar] = useTransition();
  return (
    <Boton
      variante="secundario"
      disabled={cerrando}
      onClick={() => empezar(() => cerrarSesion())}
    >
      {t("cerrarSesion")}
    </Boton>
  );
}

/**
 * El alias: el lápiz para cambiarlo. Al llegar de Google sin alias, se abre
 * solo, con uno propuesto.
 */
export function ElegirAlias({
  actual,
  sugerencia,
  abiertoAlEmpezar,
}: {
  actual: string | null;
  sugerencia: string;
  abiertoAlEmpezar: boolean;
}) {
  const t = useTranslations("Cuenta");
  const [abierto, setAbierto] = useState(abiertoAlEmpezar);
  const [estado, enviar, enviando] = useActionState<EstadoAlias, FormData>(
    guardarAlias,
    {},
  );
  const id = useId();
  // Guardado: se cierra (la acción ya ha refrescado la página).
  const [visto, setVisto] = useState(estado);
  if (estado !== visto) {
    setVisto(estado);
    if (estado.guardado) setAbierto(false);
  }

  return (
    <>
      <BotonLapiz
        etiqueta={actual ? t("cambiarAlias") : t("elegirAlias")}
        onClick={() => setAbierto(true)}
      />
      <PanelHoja
        abierto={abierto}
        alCerrar={() => setAbierto(false)}
        titulo={actual ? t("cambiarAlias") : t("elegirAlias")}
      >
        <form action={enviar} className="flex flex-col gap-4" noValidate>
          <Campo
            id={`${id}-alias`}
            name="alias"
            etiqueta={t("alias")}
            ayuda={t("aliasAyuda")}
            defaultValue={estado.alias ?? actual ?? sugerencia}
            error={estado.error ? t(`errores.${estado.error}`) : undefined}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={20}
            required
          />
          <Acciones>
            <Boton variante="secundario" onClick={() => setAbierto(false)}>
              {t("cancelar")}
            </Boton>
            <Boton type="submit" disabled={enviando}>
              {enviando ? t("guardando") : t("guardar")}
            </Boton>
          </Acciones>
        </form>
      </PanelHoja>
    </>
  );
}

/**
 * Se entró con un Google que ya tenía cuenta, y en este navegador había
 * semestres apuntados sin cuenta: ¿traerlos o descartarlos? (ADR-0019)
 */
export function PreguntaTraspaso({ semestres }: { semestres: number }) {
  const t = useTranslations("Cuenta.traspaso");
  const [abierto, setAbierto] = useState(true);
  const [fallo, setFallo] = useState(false);
  const [resolviendo, empezar] = useTransition();
  const resolver = (traer: boolean) =>
    empezar(async () => {
      const { ok } = await resolverTraspaso(traer);
      if (!ok) return setFallo(true);
      // La acción ya refresca la página.
      setAbierto(false);
    });

  return (
    <PanelHoja
      abierto={abierto}
      alCerrar={() => setAbierto(false)}
      titulo={t("titulo")}
    >
      <div className="flex flex-col gap-4">
        <p className="text-md text-texto-suave">{t("texto", { semestres })}</p>
        {fallo && (
          <p role="alert" className="text-md text-alerta">
            {t("error")}
          </p>
        )}
        <Acciones>
          <Boton
            variante="secundario"
            disabled={resolviendo}
            onClick={() => resolver(false)}
          >
            {t("descartar")}
          </Boton>
          <Boton disabled={resolviendo} onClick={() => resolver(true)}>
            {t("traer")}
          </Boton>
        </Acciones>
      </div>
    </PanelHoja>
  );
}
