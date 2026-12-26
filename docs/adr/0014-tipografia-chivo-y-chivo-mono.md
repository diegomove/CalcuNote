# ADR-0014 · Tipografía: Chivo y Chivo Mono

- **Estado:** Aceptado
- **Fecha:** 2026-12-20
- **Sustituye:** la parte tipográfica de [ADR-0012](0012-direccion-visual-cobalto.md). El resto de la dirección Cobalto sigue vigente.

## Contexto

El ADR-0012 eligió **Bricolage Grotesque** para títulos y números grandes. Al empezar el design system (issue #2), Bricolage seguía pareciendo "de IA": hoy aparece en las mismas listas que Inter, Space Grotesk, Geist o Plus Jakarta Sans, las fuentes que delatan una interfaz generada sin criterio.

Se compararon ocho alternativas sobre el mismo boceto de una asignatura: Schibsted Grotesk, Atkinson Hyperlegible Next, IBM Plex Sans + Plex Mono, Archivo, Funnel Display + Funnel Sans, Familjen Grotesk, Chivo + Chivo Mono y Newsreader + Schibsted.

Requisitos que debía cumplir cualquier candidata, comprobados en el propio fichero de la fuente:

- Licencia abierta (SIL OFL), disponible en Google Fonts.
- Todos los caracteres del español: ñ, vocales con tilde, ü, ¿, ¡ y €.
- **Cifras tabulares** (todas del mismo ancho), para que las notas se alineen en columna. Libre Franklin se descartó por no tenerlas.
- Fuente variable, para cargar un solo fichero por familia.

## Decisión

- **Chivo** (Omnibus-Type) para todo el texto: interfaz, títulos y párrafos.
- **Chivo Mono** para las **notas y los números** de la app: la nota grande, las notas de cada componente, los huecos y los porcentajes de peso.
- Las dos son de la misma fundición y comparten proporciones, así que la mono no desentona junto al texto. La mono da un punto de "instrumento de medida" sin perder calidez.
- Regla de cifras: en Chivo Mono todas las cifras miden lo mismo. Si un número va en **Chivo** dentro de una columna (por ejemplo, en una tabla), se usa `font-variant-numeric: tabular-nums`. Fuera de columnas no se fuerzan las tabulares, porque separan la coma decimal ("4 ,08").
- Se cargan con **`next/font/google`**: los ficheros se descargan al compilar y se sirven desde el propio dominio. El navegador del usuario no hace peticiones a Google, en línea con [ADR-0011](0011-observabilidad-y-consentimiento.md).

## Consecuencias

- Los tokens de tipografía del design system tienen dos familias: `--font-sans` (Chivo) y `--font-mono` (Chivo Mono).
- Las notas siempre se pintan con el token mono. Un componente que muestre una nota no elige la fuente por su cuenta.
- Se evitan en adelante, por su asociación con interfaces generadas por IA: Inter, Geist, Space Grotesk, Plus Jakarta Sans, Manrope y Bricolage Grotesque.
