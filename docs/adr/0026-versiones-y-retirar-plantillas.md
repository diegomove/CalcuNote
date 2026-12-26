# ADR-0026 · Versiones nuevas y retirar plantillas

- **Estado:** Aceptado
- **Fecha:** 2026-12-23
- **Issue:** #20
- **Concreta:** ADR-0006

## Contexto

Las versiones son inmutables (ADR-0006) y se publican desde el editor (ADR-0024). Faltaba decidir cómo se publica la siguiente, dónde se gestionan las plantillas propias y qué significa retirar una.

## Decisión

1. **«Publicar», en el editor, propone la versión siguiente** si la asignatura ya tiene plantilla. Sin cambios respecto a la última no se publica nada. La dirección de la plantilla no cambia: enseña siempre la última versión.
2. **La plantilla guarda de qué asignatura salió** (`asignatura_id`). Es privado: solo su autor ve la fila.
3. **«Mis plantillas», en la cuenta**, las lista con su versión y sus usos, y permite actualizarlas y retirarlas.
4. **No se edita la plantilla directamente.** «Actualizar» abre la asignatura de la que salió. Si ya no existe, se añade una copia de la plantilla a un semestre, que se puede crear ahí mismo, y se parte de ella. Así hay un solo editor. Al llegar desde ahí tiene un único botón, «Actualizar», que guarda la asignatura y publica la versión nueva de una vez.
5. **Retirar no borra.** La plantilla deja de buscarse, de verse y de copiarse, y se puede volver a publicar con sus versiones y sus usos. No pide confirmación, porque se deshace en el mismo sitio. Publicar una versión nueva de una retirada también la vuelve a publicar.
6. **Las copias no cambian** en ningún caso.
7. **Solo el autor:** lo exigen RLS y las funciones de la base de datos, y además la Server Action. De la fila solo puede cambiar si está retirada.
8. El límite de 30 publicaciones al día cuenta plantillas y versiones juntas.

## Consecuencias

- Las versiones anteriores se conservan, pero todavía no hay dónde verlas.
- Quien tiene una copia no se entera de que hay una versión nueva: es de la fase 2.
- Cuando modere otra persona (#21), hará falta distinguir lo que retira un moderador: el autor no debería poder volver a publicarlo.
