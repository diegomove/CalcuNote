# ADR-0018 · Bloqueo optimista: notas que se juntan y estructura que avisa

- **Estado:** Aceptado
- **Fecha:** 2026-12-21
- **Issue:** #10

## Contexto

ADR-0005 pide bloqueo optimista: cada asignatura tiene una versión y, si cambió desde que se leyó, se avisa en lugar de sobrescribir. ADR-0016 dejaba pendiente que dos pestañas abiertas se pisaran.

Hay dos sitios que guardan una asignatura, y no se parecen:

- **El panel** guarda notas solo, sin botón, medio segundo después de escribir. Un aviso cada vez que la otra pestaña guarda una nota sería ruido: casi nunca hay dos sitios tocando la misma nota.
- **El editor** guarda la estructura (evaluación, nombre, código) con un botón. Ahí sí se edita mucho de una vez, y juntar dos estructuras distintas no tiene un resultado obvio.

## Decisión

1. **Columna `asignaturas.version`**, que empieza en 1 y sube sola con un trigger al cambiar `estructura`, `nombre` o `codigo` (no al moverla). Nadie puede ponerla a mano.
2. **Toda escritura es condicional**: `update … where id = ? and version = ?`. Si no actualiza ninguna fila, alguien guardó entre la lectura y la escritura: el servidor vuelve a leer y lo intenta otra vez (hasta 3).
3. **El panel envía solo sus cambios**, cada uno con el valor que vio (`{de, a}`), y el servidor los **junta por nota**, como un merge a tres bandas (decisión del usuario):
   - si lo guardado sigue valiendo `de` (o ya vale `a`), se aplica;
   - si en otro sitio se puso otro valor, es un **conflicto**: se queda lo guardado y el panel pregunta cuál vale («Usar 5,00» / «Mantener 9,00»). Mientras, el panel enseña lo suyo y no reenvía esa nota.
   - El servidor devuelve lo guardado, y el panel muestra las notas que llegan de otro sitio salvo las que se han tocado aquí entre medias.
4. **El editor envía la versión que abrió y una firma de la estructura** (`firmaEstructura`: nombre, código y evaluación sin notas ni forma elegida). Si la versión cambió pero la firma no, solo cambiaron notas y se guarda sin más (las notas guardadas se conservan, como ya hacía). Si cambió la estructura, avisa: «Guardar la mía» (fuerza) o «Ver la guardada» (cierra y recarga). Lo escrito no se pierde hasta que se elige.

## Consecuencias

- Dos pestañas, o el móvil y el portátil, ya no se pisan las notas: se juntan solas, y solo se pregunta cuando de verdad chocan.
- Que el panel envíe cambios en lugar del árbol entero hace las peticiones más pequeñas.
- Se puede forzar la estructura propia sobre la de otro sitio: es una decisión del usuario, avisado.
