"use client";

import { useTranslations } from "next-intl";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

/** Lo poco que se usa de Cloudflare Turnstile. */
declare global {
  interface Window {
    turnstile?: {
      render(
        caja: HTMLElement,
        opciones: {
          sitekey: string;
          appearance: "interaction-only";
          language: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
        },
      ): string;
      reset(widget: string): void;
      remove(widget: string): void;
    };
  }
}

type Comprobacion = { clave: string | null; conSesion: boolean };
const ClaveComprobacion = createContext<Comprobacion>({
  clave: null,
  conSesion: true,
});

/** La clave de Turnstile (si está configurado) y si ya hay sesión. */
export function ProveedorComprobacion({
  clave,
  conSesion,
  children,
}: Comprobacion & { children: ReactNode }) {
  return (
    <ClaveComprobacion.Provider value={{ clave, conSesion }}>
      {children}
    </ClaveComprobacion.Provider>
  );
}

/**
 * Turnstile lanza un error si el widget ya no está (o aún no está listo) al
 * reiniciarlo o quitarlo; desde un efecto, eso rompería la página. No hay
 * nada que hacer: el widget nuevo, si hace falta, pedirá su token.
 */
function sinFallar(accion: () => void) {
  try {
    accion();
  } catch {
    // Nada que reiniciar o quitar.
  }
}

const PROGRAMA =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Cuánto se espera a Cloudflare tras pulsar antes de decir que no responde. */
const PACIENCIA_MS = 10_000;

let carga: Promise<void> | undefined;

/**
 * Descarga Turnstile, una vez para toda la página. No usa next/script porque
 * no vuelve a pedir uno que ha fallado.
 */
function cargar(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  carga ??= new Promise((bien, mal) => {
    const programa = document.createElement("script");
    programa.src = PROGRAMA;
    programa.async = true;
    programa.onload = () => bien();
    programa.onerror = () => {
      programa.remove();
      carga = undefined;
      mal(new Error("Turnstile no se ha descargado"));
    };
    document.head.append(programa);
  });
  return carga;
}

/**
 * La comprobación de que no es un bot (Cloudflare Turnstile, issue #14), en
 * los formularios que crean una cuenta o mandan un email. Casi siempre es
 * invisible; solo si Cloudflare duda, aparece una casilla. Deja el token en
 * un campo oculto `captcha`, que el servidor le pasa a Supabase. Si se envía
 * antes de tenerlo, el envío espera a que llegue; si Cloudflare no responde (o
 * lo para un bloqueador), se dice y se puede reintentar. Un token vale una vez: tras
 * cada envío (`reinicio` cambia) se pide otro. Con sesión no hace falta para
 * crear (salvo `siempre`), y sin clave (no está configurado) no pinta nada.
 */
export function ComprobacionHumana({
  reinicio,
  siempre = false,
}: {
  reinicio?: unknown;
  siempre?: boolean;
}) {
  const comprobacion = useContext(ClaveComprobacion);
  const clave = siempre || !comprobacion.conSesion ? comprobacion.clave : null;
  const caja = useRef<HTMLDivElement>(null);
  // El token va directo al campo (sin estado de React): así se vacía al
  // pedir otro y el envío que esperaba lo lleva al instante.
  const campo = useRef<HTMLInputElement>(null);
  const widget = useRef<string | null>(null);
  const esperando = useRef(false);
  const reloj = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [aviso, setAviso] = useState<"esperando" | "fallo" | null>(null);
  const t = useTranslations("Comprobacion");

  function poner(token: string) {
    if (!campo.current) return;
    campo.current.value = token;
    if (token) {
      clearTimeout(reloj.current);
      setAviso(null);
    }
    if (token && esperando.current) {
      esperando.current = false;
      campo.current.form?.requestSubmit();
    }
  }

  function pintar() {
    if (!clave || !window.turnstile || !caja.current || widget.current) return;
    widget.current = window.turnstile.render(caja.current, {
      sitekey: clave,
      appearance: "interaction-only",
      language: "es",
      callback: poner,
      "expired-callback": () => poner(""),
      "error-callback": () => poner(""),
    });
  }

  /** Lo intenta tres veces: un fallo suelto de la red no se nota. */
  async function preparar() {
    for (const espera of [1000, 3000, 0]) {
      try {
        await cargar();
        return pintar();
      } catch {
        if (espera) await new Promise((ya) => setTimeout(ya, espera));
      }
    }
  }

  useEffect(() => {
    if (clave) void preparar();
    // Solo al aparecer: `preparar` no depende de nada que cambie.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  // Sin token aún: se para el envío (antes de que llegue a React) y se repite
  // al llegar.
  useEffect(() => {
    const formulario = campo.current?.form;
    if (!clave || !formulario) return;
    function alEnviar(evento: SubmitEvent) {
      if (campo.current?.value) return;
      evento.preventDefault();
      evento.stopPropagation();
      if (esperando.current) return;
      esperando.current = true;
      setAviso("esperando");
      if (!widget.current) void preparar();
      reloj.current = setTimeout(() => {
        esperando.current = false;
        setAviso("fallo");
        // Otro intento desde cero, por si el widget se ha quedado colgado.
        if (widget.current)
          sinFallar(() => window.turnstile?.reset(widget.current!));
      }, PACIENCIA_MS);
    }
    formulario.addEventListener("submit", alEnviar, true);
    return () => {
      formulario.removeEventListener("submit", alEnviar, true);
      clearTimeout(reloj.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  useEffect(() => {
    if (!widget.current) return;
    if (campo.current) campo.current.value = "";
    sinFallar(() => window.turnstile?.reset(widget.current!));
  }, [reinicio]);

  useEffect(
    () => () => {
      const quitar = widget.current;
      if (quitar) sinFallar(() => window.turnstile?.remove(quitar));
      widget.current = null;
    },
    [],
  );

  if (!clave) return null;
  return (
    <>
      <input ref={campo} type="hidden" name="captcha" defaultValue="" />
      {/* Turnstile la rellena aunque sea invisible: sin el hueco del formulario. */}
      <div ref={caja} className="-mt-4 empty:hidden" />
      {aviso && (
        <p
          role={aviso === "fallo" ? "alert" : "status"}
          className={
            aviso === "fallo"
              ? "text-md text-alerta"
              : "text-md text-texto-suave"
          }
        >
          {t(aviso)}
        </p>
      )}
    </>
  );
}
