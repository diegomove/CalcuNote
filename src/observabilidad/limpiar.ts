import type { Breadcrumb, ErrorEvent, StackFrame } from "@sentry/nextjs";

/**
 * Lo único que sale hacia Sentry (issue #4, ADR-0029). El evento se construye
 * de nuevo con una lista de lo permitido, en vez de borrar lo prohibido: si el
 * SDK empieza a recoger algo más, no se envía hasta añadirlo aquí.
 */
export function limpiarEvento(evento: ErrorEvent): ErrorEvent {
  const { browser, os, runtime, nextjs, trace } = evento.contexts ?? {};
  const agente = evento.request?.headers?.["User-Agent"];
  return sinVacios({
    type: undefined,
    event_id: evento.event_id,
    timestamp: evento.timestamp,
    platform: evento.platform,
    level: evento.level,
    environment: evento.environment,
    release: evento.release,
    dist: evento.dist,
    sdk: evento.sdk && {
      ...evento.sdk,
      // Que Sentry tampoco apunte la IP desde la que le llega.
      settings: { ...evento.sdk.settings, infer_ip: "never" as const },
    },
    debug_meta: evento.debug_meta,
    fingerprint: evento.fingerprint,
    message: evento.message && limpiarTexto(evento.message),
    transaction: evento.transaction && limpiarTexto(evento.transaction),
    exception: evento.exception && {
      values: evento.exception.values?.map((e) =>
        sinVacios({
          type: e.type,
          value: e.value && limpiarTexto(e.value),
          mechanism: e.mechanism && {
            type: e.mechanism.type,
            handled: e.mechanism.handled,
          },
          stacktrace: e.stacktrace && {
            frames: e.stacktrace.frames?.map(limpiarMarco),
          },
        }),
      ),
    },
    contexts: sinVacios({
      browser,
      os,
      runtime,
      trace,
      // La ruta como patrón (/semestres/[id]); la dirección real no.
      nextjs: nextjs && {
        router_path: nextjs.router_path,
        route_type: nextjs.route_type,
      },
    }),
    // En el navegador: en qué página y con qué navegador.
    request: evento.request?.url
      ? sinVacios({
          url: limpiarTexto(evento.request.url),
          headers:
            typeof agente === "string" ? { "User-Agent": agente } : undefined,
        })
      : undefined,
    breadcrumbs: evento.breadcrumbs?.map(limpiarMiga).filter((m) => m !== null),
  });
}

/** Sin los valores de las variables: podrían ser notas. */
function limpiarMarco(m: StackFrame): StackFrame {
  return sinVacios({
    filename: m.filename && limpiarTexto(m.filename),
    abs_path: m.abs_path && limpiarTexto(m.abs_path),
    function: m.function,
    module: m.module,
    lineno: m.lineno,
    colno: m.colno,
    in_app: m.in_app,
    debug_id: m.debug_id,
  });
}

/**
 * Lo que pasó antes del error: solo las páginas y las peticiones. Los clics y
 * la consola no, que pueden llevar lo que hay en pantalla.
 */
export function limpiarMiga(miga: Breadcrumb): Breadcrumb | null {
  const datos: Record<string, unknown> = {};
  const permitidos =
    miga.category === "navigation"
      ? ["from", "to"]
      : ["fetch", "xhr", "http"].includes(miga.category ?? "")
        ? ["url", "method", "status_code", "http.method"]
        : null;
  if (!permitidos) return null;
  for (const clave of permitidos) {
    const valor: unknown = miga.data?.[clave];
    if (typeof valor === "string") datos[clave] = limpiarTexto(valor);
    else if (typeof valor === "number") datos[clave] = valor;
  }
  return sinVacios({
    type: miga.type,
    category: miga.category,
    level: miga.level,
    timestamp: miga.timestamp,
    data: datos,
  });
}

/**
 * Un texto (el mensaje de un error, una dirección) sin lo que puede ser de una
 * persona: emails, ids, tokens, notas, y lo que alguien escribió.
 */
export function limpiarTexto(texto: string): string {
  return (
    texto
      // Lo que va tras ? o # en una dirección: filtros, códigos para entrar.
      .replace(/((?:https?:\/\/|\/)[^\s?#"']*)[?#][^\s"']*/g, "$1")
      .replace(
        /[^\s@"'<>()=:,]+@[^\s@"'<>()=:,]+\.[^\s@"'<>()=:,]+/g,
        "[email]",
      )
      .replace(
        /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
        "[id]",
      )
      .replace(/\beyJ[\w-]+(?:\.[\w-]+)*/g, "[token]")
      // JSON.parse cita el texto que no entiende.
      .replace(/"[^]*" is not valid JSON/, "[texto] is not valid JSON")
      // Postgres cita el valor que falla tras dos puntos.
      .replace(/: "[^]*"/g, ': "[texto]"')
      // Las notas con decimales. Las versiones (16.5.3) no.
      .replace(/(?<![\w.,])\d+[.,]\d+(?![\w]|[.,]\d)/g, "[número]")
      .slice(0, 500)
  );
}

/** Sin las claves que no tienen valor. */
function sinVacios<T extends object>(objeto: T): T {
  return Object.fromEntries(
    Object.entries(objeto).filter(([, v]) => v !== undefined),
  ) as T;
}
