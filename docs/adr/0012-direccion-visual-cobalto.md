# ADR-0012 · Dirección visual "Cobalto"

- **Estado:** Sustituido: la tipografía por [ADR-0014](0014-tipografia-chivo-y-chivo-mono.md) y la parte visual por [ADR-0015](0015-paneles-de-asignatura-y-paleta-grafito.md).
- **Fecha:** 2026-12-19

## Contexto

Se buscaba una estética **minimalista y sobria con un toque cercano**, que evitara el aspecto genérico de las interfaces generadas por IA (Inter, índigo de Tailwind, degradados, tarjetas con sombra suave por todas partes). Se compararon cuatro bocetos: Papel, Grafito, Cobalto y Mandarina.

![Boceto Cobalto](../design/cobalto-boceto.png)

## Decisión

Dirección **Cobalto**:

- Fondo blanco limpio y un **único acento azul cobalto** (`#2443D6` como punto de partida).
- Tipografía **Bricolage Grotesque** para los títulos y los números grandes. Queda por decidir si se usa también en el texto largo o se combina con una sans neutra.
- **Barra apilada** que muestra cuánto aporta cada bloque a la nota, con lo pendiente rayado y una marca en el aprobado.
- Huecos pendientes con **borde punteado** y la nota necesaria dentro.
- Mensajes de ayuda en un _callout_ con fondo azul muy claro.

## Consecuencias

- Hay que desarrollar un **design system** con tokens (primitivos → semánticos → de componente), incluida la **versión oscura** del cobalto y los colores de estado (aprobado, en riesgo, suspenso) con contraste AA, siempre acompañados de icono y texto.
- Prohibido usar el estilo por defecto de shadcn/Tailwind sin pasar por los tokens.
