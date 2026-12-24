# ADR-0028 · Propuestas de cambio a plantillas de otros

- **Estado:** Aceptado
- **Fecha:** 2026-12-24
- **Issue:** #67
- **Concreta:** ADR-0006

## Contexto

Quien veía un error en la plantilla de otra persona solo podía reportarla al moderador o publicar otra. El ADR-0006 dejó las propuestas de cambio para la fase 2, pero con lo necesario preparado: cada copia recuerda su plantilla y su versión, y los componentes conservan su id. El usuario ha decidido adelantarlas.

## Decisión

1. **Se propone desde una copia.** «Publicar», en su editor, ofrece proponer los cambios al autor o publicarla como propia. Se envía la evaluación entera, sin notas, con las mismas comprobaciones que al publicar.
2. **Proponen las cuentas reales con alias**, como mucho 10 al día, sin contar las que sustituyen o retiran. Hay una pendiente por persona y plantilla: proponer otra vez la sustituye, con un id nuevo, para que el autor no acepte algo distinto de lo que miraba.
3. **Se compara siempre con la versión actual**, aunque la copia sea de una anterior; si lo es, se avisa. `diferencias`, en `src/domain`, reconoce los elementos por su id y lista lo que cambia. Debajo se ve la evaluación completa tal como quedaría.
4. **No se mezclan cambios.** Aceptar publica la propuesta tal cual, como versión siguiente. Si la plantilla ha cambiado desde que el autor abrió la página, no se acepta hasta que vuelva a mirarla.
5. **Solo el autor acepta o rechaza**, y lo comprueba la base de datos. Quien propone ve la respuesta en su cuenta y puede retirarla mientras esté pendiente. La tabla está cerrada a la API.
6. **Al aceptar, la plantilla se separa de la asignatura de la que salió.** Esa asignatura no se toca y no tiene los cambios, así que actualizar desde ella los desharía. «Actualizar» parte de una copia de la última versión.

## Consecuencias

- La versión publicada sale con el alias del autor: a quien la propuso no se le menciona.
- Dos propuestas a la vez no se juntan: tras aceptar una, la otra se compara con el resultado, y aceptarla puede deshacer la primera. La lista de cambios lo enseña.
- No hay avisos: las propuestas se ven al entrar en la cuenta.
- Una plantilla cuyo autor borró su cuenta no admite propuestas. Si el autor solo deja de entrar, se quedan sin respuesta.
