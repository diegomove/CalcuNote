import { Nota, unir } from "@/components/ui";

export type TrozoTira = {
  id: string;
  nombre: string;
  /** Peso en la nota final: el ancho relativo del trozo. */
  peso: number;
  /** Nota ya formateada: la del alumno o, en un hueco, la necesaria. */
  texto: string;
  estado: "evaluado" | "pendiente" | "imposible";
};

/**
 * Tira de componentes que hace de borde superior del panel. Cada trozo es tan
 * ancho como lo que pesa. Lo evaluado va en grafito sólido; lo pendiente, rayado
 * y con la nota necesaria en azul claro. Es un resumen visual: el detalle
 * accesible está en los campos del panel desplegado.
 */
export function Tira({ trozos }: { trozos: TrozoTira[] }) {
  return (
    <div aria-hidden="true" className="flex h-13 gap-0.5 bg-linea">
      {trozos.map((t) => (
        <span
          key={t.id}
          title={t.nombre}
          style={{ flexGrow: t.peso }}
          className={unir(
            "@container flex min-w-0 basis-0 flex-col items-center justify-center overflow-hidden px-0.5 leading-tight",
            "transition-colors duration-(--duracion-media) ease-salida",
            t.estado === "evaluado"
              ? "bg-evaluado text-sobre-evaluado"
              : "bg-pendiente rayado-pendiente",
            t.estado === "pendiente" && "text-pendiente-texto",
            t.estado === "imposible" && "text-alerta",
          )}
        >
          <span className="w-full truncate text-center text-xs opacity-85 @max-[2.875rem]:hidden">
            {t.nombre}
          </span>
          <Nota
            className={unir(
              "text-md",
              t.estado === "evaluado" ? "font-semibold" : "font-normal",
            )}
          >
            {t.texto}
          </Nota>
        </span>
      ))}
    </div>
  );
}
