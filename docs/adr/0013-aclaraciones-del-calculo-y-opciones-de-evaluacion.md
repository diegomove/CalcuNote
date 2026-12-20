# ADR-0013 · Aclaraciones del cálculo y opciones de evaluación

- **Estado:** Aceptado
- **Fecha:** 2026-12-20
- **Complementa:** [ADR-0007](0007-modelo-de-calculo.md) (modelo de cálculo) y [ADR-0005](0005-arbol-de-componentes-en-jsonb.md) (forma del árbol). No los sustituye.

## Contexto

Al implementar el motor de cálculo con TDD (issue #3) aparecieron casos que el ADR-0007 no resolvía: cuándo se incumple un mínimo, mínimos de bloque en la nota necesaria, pesos que no suman 100, cuándo está aprobada una asignatura y cómo se redondea lo que se muestra.

Además, muchas guías docentes tienen **varias formas de evaluar** la misma asignatura (continua o final). En unas cuenta la que más le conviene al alumno, por ejemplo `Exámenes = max(0,3·Parcial + 0,7·Final, Final)`. En otras cuenta la que el alumno escogió al principio del semestre.

## Decisión

### 1. Un mínimo solo se incumple con el componente totalmente evaluado

Una hoja está evaluada si tiene nota. Un bloque lo está si no queda ningún hueco por debajo. Mientras quede algún hueco, el mínimo no penaliza: de él se encarga la nota necesaria.

### 2. La nota necesaria también respeta los mínimos de los bloques

El árbol se recorre **de abajo arriba**. En cada bloque con un mínimo pendiente, sus huecos reciben como **suelo** la nota uniforme que deja el bloque justo en su mínimo, respetando los suelos que ya vienen de más abajo. Después se calcula la nota uniforme `x` de toda la asignatura, con el algoritmo iterativo del ADR-0007, y cada hueco pide `max(x, su suelo)`.

Si el suelo de un bloque supera el máximo de la escala, la nota necesaria es _imposible_, con el motivo "no puedes llegar al mínimo de N en X".

### 3. Pesos

- Si los pesos de algún nivel suman **menos de 100 %**, la asignatura es **inválida**: no se calcula y se muestra qué nivel falla y cuánto suma. Se puede guardar igualmente. **Esto cambia el PRD**, que decía "avisa, pero calcula".
- Si suman **más de 100 %**, se permite (sirve para trabajos que suben nota), y la nota final de la asignatura se acota al máximo de la escala. **Los bloques no se acotan**: solo la nota final.
- Un componente que **pesa 0** no cuenta: no aporta, no tiene mínimo, no deja su bloque pendiente y no pide nota. Si los únicos huecos que quedan pesan 0, no hay nota necesaria.
- La suma se compara con una tolerancia de `1e-9`. Así, 33,4 + 33,3 + 33,3 (que en coma flotante da 99,99999999999999) es válido, y 33,3 × 3 = 99,9 no lo es.

### 4. Precisión y visualización

- **Sin redondeo**: el ADR-0007 no cambia en esto. Todas las comparaciones (aprobado, mínimos, pesos) usan la nota exacta con una tolerancia de `1e-9`. Esa tolerancia es mucho mayor que el error de coma flotante (~1e-14) y mucho menor que cualquier diferencia real (0,01).
- Una nota se **muestra truncada** a los decimales de la escala: `⌊n·10^d + 1e-9⌋ / 10^d`, con coma decimal y siempre con `d` decimales.
- Una **nota necesaria se muestra redondeada hacia arriba**: `⌈n·10^d − 1e-9⌉ / 10^d`. Si hace falta un 4,91, se muestra 5,0, porque mostrar 4,9 diría que basta con algo que no basta. Es el mismo principio del ADR-0007 (lo mostrado nunca contradice el estado), aplicado en la otra dirección.
- Una nota necesaria nunca se muestra por debajo del mínimo de la escala.

### 5. Estado de la asignatura

Se evalúan dos escenarios: el **peor caso** (todos los huecos con el mínimo de la escala, con lo que los mínimos pendientes se incumplen) y el **mejor caso** (todos con el máximo).

Con niveles en modo `en_orden`, la nota ya no crece siempre con los huecos: el relleno decide la rama. Por eso los dos escenarios se calculan **en cada rama aún posible**. Es aprobada solo si aprueba el peor caso de todas, y suspensa solo si no aprueba el mejor caso de ninguna. Forzar una rama ignora su condición, así que la duda siempre se resuelve hacia "en curso", nunca prometiendo de más.

| Estado       | Cuándo                                            |
| ------------ | ------------------------------------------------- |
| **Aprobada** | El peor caso llega al aprobado: ya no puede bajar |
| **Suspensa** | Ni el mejor caso llega al aprobado                |
| **En curso** | Todo lo demás                                     |

Los **créditos conseguidos** solo cuentan las asignaturas aprobadas. Los créditos son opcionales.

### 6. Opciones de evaluación

- Un bloque, o la asignatura entera, puede tener **varias opciones de pesos sobre los mismos hijos**. Cada nota se guarda una sola vez y cada opción es una fila de pesos que apunta a ellas. Un hijo que no aparece en una opción pesa 0 y **no cuenta** en ella.
- Con opciones, el peso propio de cada hijo no se usa. Los pesos de **cada opción** deben sumar al menos 100 %.
- **Modo `elegida`**: cuenta la opción que el alumno escogió.
- **Modo `mejor`**: cuenta la que más nota da. Si empatan, la primera. El resultado indica qué opción se está aplicando en cada nivel.
- **Mínimos con herencia**: el mínimo del hijo vale en todas las opciones, salvo que una opción lo **sobrescriba** (con un número) o lo **quite** (con `null`). Si la clave no aparece, se hereda. Un hijo que pesa 0 en una opción no tiene mínimo en ella.
- **Modo `mejor` con un mínimo incumplido**: esa opción se **descarta**, tanto si el mínimo es de un hijo directo como de algo más abajo (los dos casos llevarían al tope). Si habría dado más nota, se explica ("Se aplica Solo final porque no llegas al mínimo de 5 en el Parcial"). Si todas incumplen algún mínimo, se aplica la de mayor media y entra el tope.
- **Nota necesaria con opciones**: se prueba cada combinación de opciones de los niveles en modo `mejor` (en la práctica son 2–4) y se devuelve la que **pide menos**. Una combinación sin huecos que cuenten se decide por la nota que ya hay (asegurada o imposible). El orden de preferencia es: primero una que ya esté asegurada; si no, la que tenga la nota necesaria más alta más baja. El resultado dice con qué opciones se ha calculado.

- **Modo `en_orden`** (añadido el 2026-12-20, issue #30). Sirve para las guías que aplican una fórmula u otra **según una condición**, no según cuál da más nota. Por ejemplo: "si Parcial ≥ 4, (Final·0,5 + Parcial·0,5)·0,8 + Lab·0,2; si no, Final·0,8 + Lab·0,2". Funciona como un `CASE WHEN … ELSE … END` de SQL:
  - **Condiciones.** Las opciones se revisan de arriba abajo y se aplica la **primera cuyas condiciones se cumplen**. Una condición sin nota todavía no está incumplida, así que mientras no se sepa se aplica la primera.
  - **Qué es condición y qué es mínimo** (decisión del usuario):
    - **Condiciones**: solo los mínimos con número que pone **la propia opción**. Pueden ir sobre cualquier hijo de su nivel, pese o no en esa opción. Por ejemplo, "si Parcial ≥ 4, el Final vale el 100 %".
    - **Mínimos normales**: los del **propio elemento**, en todas las ramas. Si no se cumplen, suspendes con el tope.
    - Un `null` en la opción sigue quitando el mínimo del elemento en esa opción.
  - **La última opción es el `ELSE`**: se aplica si no se cumple ninguna de las anteriores. No tiene condiciones: los mínimos que pone son mínimos normales, como en los otros modos.
  - **Opciones saltadas.** Cada opción que se salta se explica con un motivo `opcion_descartada`, igual que en `mejor`.
  - **Nota necesaria.** Se calcula para cada rama que aún se puede aplicar. Una opción deja de ser posible cuando ya incumple una condición, y las siguientes, cuando una anterior las cumple seguro (el hijo ya llega con lo pendiente a 0).
    - **Para ir por una rama hay que cumplir sus condiciones**, así que cuentan como un mínimo más. A un hijo que solo es condición, porque no pesa en esa rama, se le pide exactamente la nota de la condición.
    - **Si queda más de una rama posible**, se muestra la **más exigente**, para no prometer nunca de más (decisión del usuario).
    - **Las ramas imposibles no cuentan** mientras quede alguna posible: decir "ya no es posible" cuando sí lo es sería igual de grave.
    - **Solo es imposible si lo son todas.** El orden entre ramas es: imposible < asegurado < nota por hueco (la más alta que pide).
    - **Limitación conocida.** Con una rama imposible y otra asegurada, el resultado es "asegurado". Pero en ese caso significa "asegurado si no entras en la rama imposible": sacar más nota en la condición te haría suspender. Solo pasa con guías en las que la rama de la condición puede dar mucha menos nota que el `ELSE`. Se revisará si aparece un caso real.
    - **Si hay niveles en modo `mejor`**, dentro de cada rama se toma la combinación que pide menos.
  - **Alternativa descartada: suponer la misma nota `x` también en la condición**, de modo que `x` decida la rama. La nota final deja de crecer siempre con `x`: puede bajar al cruzar la condición si la primera rama da menos. Entonces buscar el `x` mínimo deja de ser sencillo, y el resultado sería difícil de explicar.

- **Opciones que llegan a cualquier profundidad** (añadido el 2026-12-20, issue #35). Una opción puede dar **peso, mínimo o condición a cualquier componente de su subárbol**, no solo a sus hijos. Así una forma de evaluar de la asignatura entera cambia también los pesos de dentro de un bloque. Ejemplo real: "Exámenes 80 %; si el Final llega a 3,5, Parcial 40 % y Final 60 % del bloque; si no, Final 100 %".
  - **Herencia.** Lo que fija la opción aplicada en un nivel baja a los niveles de debajo. Un bloque sin opciones propias toma de ahí el peso de sus hijos (si no aparece, el suyo). Un bloque con opciones propias usa las suyas.
  - **Pesos.** Los de cada nivel deben sumar 100 % con cada opción de arriba. El error lleva el bloque y la opción.
  - **Evaluación.** El recorrido sigue siendo en postorden, pero los hijos se evalúan **una vez por opción candidata**, porque sus notas dependen de ella. Cada resumen lleva las notas de todo su subárbol, para comprobar condiciones sobre nietos.
  - **Nota necesaria.** Las condiciones bajan como mínimos. Un bloque que no pesa en la rama pero contiene una condición se conserva con peso 0, para pedir la nota de la condición.
  - **Decisión del usuario.** En el editor, una forma de evaluar es una pestaña con **todos los pesos** de la asignatura. No hay formas por bloque, aunque el motor las sigue admitiendo.

### 7. Forma de los datos y motivos

- Los esquemas **Zod** de `src/domain/esquemas.ts` son la fuente de verdad del árbol (amplían el ADR-0005 con `evaluacion`), y los tipos de TypeScript se derivan de ellos. Además de la forma, validan: notas, mínimos, objetivo y tope dentro de la escala; ids únicos en todo el árbol; que la opción elegida exista; que las opciones solo hablen de componentes de su nivel o de más abajo; y que cada bloque tenga algún hijo.
- El motor devuelve **motivos y errores como datos** (`{ tipo: "minimo_incumplido", componenteId, minimo, nota }`), no como frases. El texto lo pone la interfaz con next-intl.

## Consecuencias

- El PRD se actualiza: los pesos por debajo del 100 % invalidan el cálculo, y se añaden las opciones de evaluación.
- La interfaz tendrá que permitir crear opciones, escoger una (modo `elegida`), mostrar la opción aplicada y los mínimos heredados (en gris, con "restablecer").
- Probar todas las combinaciones de opciones es exponencial en el número de niveles con modo `mejor`. Con los árboles reales (1–2 niveles con opciones, 2–4 opciones en cada uno) son muy pocas, pero si algún día crecen habría que revisarlo.
- La migración de la tabla de asignaturas aún no existe, así que el formato ampliado del árbol no obliga a migrar datos.
