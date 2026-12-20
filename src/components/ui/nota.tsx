import { unir } from "./unir";

/**
 * Una nota ya formateada ("4,08"), en Chivo Mono. En una fuente monoespaciada
 * la coma ocupa lo mismo que una cifra y deja un hueco ("4 , 08"); aquí se
 * estrecha. Como se estrecha en todas las notas, las columnas siguen alineadas.
 * El texto queda seguido ("4,08") para los lectores de pantalla.
 */
export function Nota({
  children,
  className,
}: {
  children: string;
  className?: string;
}) {
  const coma = children.indexOf(",");
  return (
    <span className={unir("font-mono", className)}>
      {coma === -1 ? (
        children
      ) : (
        <>
          {children.slice(0, coma)}
          <span className="-mx-[0.17em]">,</span>
          {children.slice(coma + 1)}
        </>
      )}
    </span>
  );
}
