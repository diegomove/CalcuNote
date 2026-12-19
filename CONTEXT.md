# CONTEXT — Lenguaje del dominio

Glosario compartido. El código, los issues y la documentación usan **exactamente** estos términos.

| Término                            | Definición                                                                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Semestre**                       | Agrupación de asignaturas de un usuario (p. ej. "2º curso · 1er cuatrimestre"). Tiene nombre, curso académico opcional y posición en la lista.           |
| **Asignatura (del usuario)**       | Una asignatura dentro de un semestre del usuario. Contiene su escala, créditos, nota objetivo, tope y el árbol de componentes con las notas.             |
| **Componente**                     | Nodo del árbol de evaluación de una asignatura (p. ej. "Teoría", "Examen final"). Tiene id estable, nombre, peso, nota mínima opcional e hijos o nota.   |
| **Bloque**                         | Componente con hijos (nivel 1 en la interfaz del MVP).                                                                                                   |
| **Hoja**                           | Componente sin hijos: es donde se introduce una nota.                                                                                                    |
| **Hueco**                          | Hoja sin nota todavía.                                                                                                                                   |
| **Peso**                           | Porcentaje que aporta un componente dentro de su nivel. Los pesos de un mismo nivel deberían sumar 100 %.                                                |
| **Nota mínima**                    | Nota que un componente debe alcanzar para que la asignatura pueda aprobarse. Opcional.                                                                   |
| **Tope**                           | Nota máxima que puede tener la asignatura si no se cumple alguna nota mínima. Por defecto, el 90 % de la nota de aprobado.                               |
| **Escala**                         | Sistema de calificación de una asignatura: mínimo, máximo, nota de aprobado y decimales. Solo numérica y lineal en el MVP.                               |
| **Nota actual**                    | Media ponderada del árbol contando 0 en los huecos, con el tope aplicado si procede. Es la nota principal que se muestra.                                |
| **Nota necesaria**                 | Nota que hace falta en cada hueco para alcanzar el objetivo, respetando las notas mínimas.                                                               |
| **Nota objetivo**                  | Nota que el usuario quiere alcanzar en una asignatura. Por defecto, la nota de aprobado.                                                                 |
| **Normalizar**                     | Convertir una nota de su escala a 0–10: `(nota − mín) / (máx − mín) · 10`.                                                                               |
| **Media del semestre**             | Media aritmética simple de las notas actuales normalizadas de las asignaturas del semestre.                                                              |
| **Créditos conseguidos**           | Suma de los créditos de las asignaturas aprobadas de un semestre.                                                                                        |
| **Catálogo**                       | Jerarquía pública Universidad → Grado → Asignatura del catálogo.                                                                                         |
| **Asignatura del catálogo**        | Entidad única dentro de un grado (p. ej. "Cálculo I" del Grado en Matemáticas de la UPM). No contiene la forma de evaluar.                               |
| **Plantilla**                      | Forma concreta de evaluar una asignatura del catálogo, publicada por un autor. Tiene curso académico y grupo/profesor opcionales.                        |
| **Versión de plantilla**           | Instantánea inmutable (v1, v2…) del árbol y la configuración de una plantilla.                                                                           |
| **Copia**                          | Asignatura del usuario creada a partir de una versión de plantilla. Es independiente y editable, y recuerda su origen.                                   |
| **Publicar**                       | Crear una plantilla (o una versión nueva de una propia) a partir de una asignatura del usuario, **sin sus notas**.                                       |
| **Despublicar**                    | Retirar una plantilla de la librería. Las copias existentes no cambian.                                                                                  |
| **Verificada / sin verificar**     | Estado de una entrada del catálogo: precargada de fuentes oficiales o revisada por un moderador, frente a creada por un usuario y pendiente de revisión. |
| **Cuenta anónima**                 | Cuenta creada automáticamente al entrar, sin registro. Puede convertirse en cuenta real.                                                                 |
| **Alias**                          | Nombre público con el que un usuario firma sus plantillas.                                                                                               |
| **Propuesta de cambio** _(fase 2)_ | Petición de un usuario para modificar una plantilla ajena, que acepta o rechaza su autor.                                                                |
