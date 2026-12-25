import { captureMessage } from "@sentry/nextjs";

/**
 * Los errores de la base de datos que son parte del uso normal: los propios
 * (CN…), repetidos, no encontrados y sesiones caducadas.
 */
const ESPERADOS = /^(CN\d{3}|23505|P0002|PGRST116|PGRST30[13])$/;

/**
 * El `fetch` de Supabase, que además avisa a Sentry de los fallos inesperados.
 * Las acciones los convierten en un «no se ha podido guardar», así que sin
 * esto no llegarían (issue #4). Solo van el código y la ruta: el mensaje de
 * Postgres puede citar una fila entera, con sus notas.
 */
export const fetchVigilado: typeof fetch = async (entrada, opciones) => {
  const avisar = (codigo: string) => {
    const peticion = entrada instanceof Request ? entrada : undefined;
    const ruta = new URL(peticion?.url ?? String(entrada)).pathname;
    const metodo = opciones?.method ?? peticion?.method ?? "GET";
    captureMessage(`Supabase: ${codigo} en ${metodo} ${ruta}`, {
      level: "error",
      fingerprint: ["supabase", codigo, metodo, ruta],
    });
  };

  let respuesta: Response;
  try {
    respuesta = await fetch(entrada, opciones);
  } catch (e) {
    avisar("sin respuesta");
    throw e;
  }
  if (respuesta.ok) return respuesta;
  // 429 al entrar o renovar la sesión: hay que subir el límite en Supabase.
  if (respuesta.status >= 500 || respuesta.status === 429)
    avisar(String(respuesta.status));
  else if (respuesta.url.includes("/rest/v1/")) {
    const cuerpo: unknown = await respuesta
      .clone()
      .json()
      .catch(() => null);
    const codigo =
      cuerpo && typeof cuerpo === "object" && "code" in cuerpo
        ? String(cuerpo.code)
        : String(respuesta.status);
    if (!ESPERADOS.test(codigo)) avisar(codigo);
  }
  return respuesta;
};
