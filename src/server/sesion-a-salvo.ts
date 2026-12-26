/**
 * Un `fetch` para Supabase que recuerda si ha rechazado renovar la sesión por
 * demasiadas peticiones (429, issue #24). En ese caso la librería la da por
 * perdida y borra sus cookies, pero la sesión sigue valiendo: quien lo use no
 * debe guardar ese borrado. Los límites van por IP y todos llegan con la del
 * servidor, así que un pico de visitas dejaría sin sus notas a quien no se ha
 * registrado: su sesión es lo único que lleva a ellas.
 */
export function conLimite(base: typeof fetch) {
  let superado = false;
  const fetchConLimite: typeof fetch = async (entrada, opciones) => {
    const respuesta = await base(entrada, opciones);
    if (respuesta.status === 429) {
      const { pathname } = new URL(
        entrada instanceof Request ? entrada.url : String(entrada),
      );
      if (pathname.endsWith("/auth/v1/token")) superado = true;
    }
    return respuesta;
  };
  return { fetch: fetchConLimite, superado: () => superado };
}
