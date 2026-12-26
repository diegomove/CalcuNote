import { DSN } from "./dsn";

/** Avisa a Sentry de un error del navegador que ya se ha tratado. */
export function avisarError(error: unknown) {
  if (DSN)
    import("./sentry-navegador")
      .then((s) => s.captureException(error))
      // Sin conexión o con un bloqueador: no hay a quién avisar.
      .catch(() => {});
}

/**
 * Descarga el SDK cuando la página ya ha cargado, para no retrasarla, y le
 * pasa los errores que haya habido mientras tanto.
 */
export function vigilarNavegador() {
  if (!DSN) return;
  const pendientes: unknown[] = [];
  const guardar = (e: ErrorEvent | PromiseRejectionEvent) => {
    pendientes.push("reason" in e ? e.reason : e.error);
  };
  const cargar = () =>
    import("./sentry-navegador")
      .then((s) => pendientes.forEach((e) => s.captureException(e)))
      .catch(() => {})
      .finally(() => {
        window.removeEventListener("error", guardar);
        window.removeEventListener("unhandledrejection", guardar);
      });
  window.addEventListener("error", guardar);
  window.addEventListener("unhandledrejection", guardar);
  if (document.readyState === "complete") void cargar();
  else window.addEventListener("load", () => void cargar(), { once: true });
}
