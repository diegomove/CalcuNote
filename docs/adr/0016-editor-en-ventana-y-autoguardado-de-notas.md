# ADR-0016 · Editor de asignatura en ventana emergente y autoguardado de notas

- **Estado:** Aceptado
- **Fecha:** 2026-12-20

## Contexto

Una asignatura tiene dos tipos de cambios con frecuencias muy distintas:

- **La estructura** (bloques, elementos, pesos y mínimos) se define una vez por cuatrimestre y se toca poco.
- **Las notas** se escriben muchas veces, y el alumno quiere ver al instante cómo cambia la nota que necesita.

## Decisión

1. **La estructura se edita en una ventana emergente**, no dentro del panel:
   - El panel queda solo para ver la nota y escribir notas (ADR-0015).
   - Se usa `<dialog>` nativo. Atrapa el foco, se cierra con Esc y deja el resto de la página inerte.
   - En móvil ocupa la pantalla completa; en escritorio es un panel centrado.
   - Se abre con el parámetro `?editar=` de la dirección, así que el botón "atrás" del móvil la cierra.
   - Tiene botón **Guardar**: un árbol a medias (pesos que aún no suman 100) no debe guardarse solo.
   - **El mínimo es una opción avanzada** (decisión del usuario): está oculto tras "Mostrar opciones avanzadas", al final de la lista. Así cada fila queda en nombre y peso, en una línea también en el móvil. Empieza desplegado si la asignatura ya tiene mínimos, y se despliega solo si un mínimo tiene un error. Ocultarlo no borra los mínimos escritos. Ahí irán también las opciones de evaluación y el tope.
2. **Las notas se guardan solas**, medio segundo después del último cambio:
   - **No hay indicador de "guardado"**: si todo va bien, no se muestra nada (decisión del usuario, en la línea de no mostrar información que no aporta).
   - **Si falla, se avisa con texto** junto al panel y se reintenta. Sin ese aviso, una nota perdida pasaría desapercibida.
   - Nunca hay dos envíos a la vez, y lo pendiente se envía al ocultar la pestaña.

## Consecuencias

- Hay dos caminos de escritura: `guardarAsignatura` (editor) y `guardarNotas` (panel). Los dos validan el árbol con el mismo esquema Zod.
- ~~Hasta el bloqueo optimista (issue #10), dos pestañas abiertas pueden pisarse: gana el último guardado.~~ Resuelto en ADR-0018.
- Cerrar el editor sin guardar descarta el borrador sin preguntar. Si resulta molesto, se añadirá una confirmación.
