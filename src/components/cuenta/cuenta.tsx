"use client";

import { useTranslations } from "next-intl";
import Script from "next/script";
import { useActionState, useId, useRef, useState, useTransition } from "react";

import {
  Acciones,
  Boton,
  BotonLapiz,
  Campo,
  ComprobacionHumana,
  PanelHoja,
} from "@/components/ui";
import {
  cerrarSesion,
  continuarConGoogle,
  entrarConEmail,
  entrarConTokenDeGoogle,
  guardarAlias,
  resolverTraspaso,
  type EstadoAlias,
  type EstadoEmail,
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

/** Lo poco que se usa de la librería de Google (Google Identity Services). */
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(opciones: {
            client_id: string;
            callback: (respuesta: { credential: string }) => void;
            nonce: string;
            context: "signin";
            use_fedcm_for_button: boolean;
          }): void;
          renderButton(
            caja: HTMLElement,
            opciones: {
              type: "standard";
              theme: "outline";
              size: "large";
              text: "continue_with";
              shape: "rectangular";
              logo_alignment: "left";
              locale: string;
            },
          ): void;
        };
      };
    };
  }
}

async function resumenSha256(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(texto),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * El botón oficial de Google. Google enseña el nombre de esta página (no el
 * dominio de Supabase) y le da un token que se le pasa a Supabase. El nonce:
 * a Google se le da resumido y a Supabase sin resumir, que comprueba que
 * coinciden; así un token robado de otra página no sirve aquí.
 */
export function BotonGoogleOficial({ clientId }: { clientId: string }) {
  const t = useTranslations("Cuenta");
  const caja = useRef<HTMLDivElement>(null);
  const [entrando, empezar] = useTransition();
  const [fallo, setFallo] = useState(false);

  async function pintar() {
    const google = window.google;
    if (!google || !caja.current) return;
    const nonce = crypto.randomUUID();
    google.accounts.id.initialize({
      client_id: clientId,
      nonce: await resumenSha256(nonce),
      context: "signin",
      use_fedcm_for_button: true,
      callback: ({ credential }) =>
        empezar(async () => {
          // Si va bien, lleva a la cuenta y no vuelve aquí.
          const r = await entrarConTokenDeGoogle(credential, nonce);
          setFallo(!r.ok);
        }),
    });
    google.accounts.id.renderButton(caja.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      logo_alignment: "left",
      locale: "es",
    });
  }

  return (
    <div className="flex flex-col gap-3">
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onReady={() => void pintar()}
      />
      {/* Google pinta aquí su botón (40 px de alto; la caja llega a 44). */}
      <div
        ref={caja}
        className="flex min-h-11 items-center self-start"
        hidden={entrando}
      />
      {entrando && (
        <p className="flex min-h-11 items-center text-md text-texto-suave">
          {t("entrando")}
        </p>
      )}
      {fallo && (
        <p role="alert" className="text-md text-alerta">
          {t("errorGoogle")}
        </p>
      )}
    </div>
  );
}

/**
 * Entrar con el email (issue #14): se pide un código, que llega con un
 * enlace, y se escribe aquí. «Usar otro email» empieza de cero.
 */
export function EntrarConEmail() {
  const [intento, setIntento] = useState(0);
  return (
    <FormularioEmail key={intento} alCambiar={() => setIntento((n) => n + 1)} />
  );
}

function FormularioEmail({ alCambiar }: { alCambiar: () => void }) {
  const t = useTranslations("Cuenta.email");
  const [estado, enviar, enviando] = useActionState<EstadoEmail, FormData>(
    entrarConEmail,
    { paso: "email" },
  );
  const id = useId();
  const error = estado.error && (
    <p role="alert" className="text-md text-alerta">
      {t(`errores.${estado.error}`)}
    </p>
  );

  if (estado.paso === "codigo") {
    return (
      <form action={enviar} className="flex flex-col gap-4" noValidate>
        <p className="text-md">{t("enviado", { email: estado.email ?? "" })}</p>
        <Campo
          id={`${id}-codigo`}
          name="codigo"
          etiqueta={t("codigo")}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={10}
          numerico
          error={estado.error === "codigo" ? t("errores.codigo") : undefined}
          autoFocus
        />
        {estado.error !== "codigo" && error}
        <div className="flex flex-wrap gap-3">
          <Boton type="submit" disabled={enviando}>
            {enviando ? t("entrando") : t("entrar")}
          </Boton>
          <Boton variante="secundario" onClick={alCambiar}>
            {t("otro")}
          </Boton>
        </div>
      </form>
    );
  }

  return (
    <form action={enviar} className="flex flex-col gap-4" noValidate>
      <p className="text-md text-texto-suave">{t("o")}</p>
      <Campo
        id={`${id}-email`}
        name="email"
        type="email"
        etiqueta={t("campo")}
        defaultValue={estado.email}
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        error={estado.error === "email" ? t("errores.email") : undefined}
      />
      <ComprobacionHumana reinicio={estado} siempre />
      {estado.error !== "email" && error}
      <Boton type="submit" className="self-start" disabled={enviando}>
        {enviando ? t("pidiendo") : t("pedir")}
      </Boton>
    </form>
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
