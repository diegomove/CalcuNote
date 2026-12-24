import type { Evento } from "./limpiar";

type Cliente = ReturnType<(typeof import("./posthog"))["arrancar"]>;

let cliente: Promise<Cliente | null> | undefined;

/** Descarga y arranca PostHog, una vez. Llamar solo si se ha aceptado. */
export function encender(clave: string) {
  cliente ??= import("./posthog")
    .then((m) => m.arrancar(clave))
    // Sin conexión o con un bloqueador: no se mide, y la app sigue igual.
    .catch(() => null);
}

/** Apunta algo que ha pasado. Si no se ha aceptado, no hace nada. */
export function medir(evento: Evento) {
  void cliente?.then((p) =>
    p?.capture(evento.nombre, "datos" in evento ? evento.datos : undefined),
  );
}

/**
 * De quién es lo que se mide: el id de su cuenta, también si es anónima. Sin
 * cuenta (o al cerrar sesión), un id al azar.
 */
export function identificar(usuarioId: string | null) {
  void cliente?.then((p) => {
    if (!p) return;
    if (usuarioId) {
      if (p.get_distinct_id() !== usuarioId) p.identify(usuarioId);
    } else if (p.get_property("$user_id")) p.reset();
  });
}

/** Al retirar el permiso: desde ya no sale nada, ni al cerrar la página. */
export async function apagar() {
  const p = await cliente;
  cliente = undefined;
  p?.opt_out_capturing();
}

/** Borra del navegador lo que PostHog haya guardado. */
export function borrarLoGuardado() {
  for (const almacen of [localStorage, sessionStorage])
    for (const clave of Object.keys(almacen))
      if (/^(__)?ph_/.test(clave)) almacen.removeItem(clave);
}
