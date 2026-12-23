# ADR-0023 · Añadir al catálogo lo que falta

- **Estado:** Aceptado
- **Fecha:** 2026-12-23
- **Issue:** #17
- **Concreta:** ADR-0009

## Contexto

El RUCT llega hasta el grado (ADR-0022): las asignaturas, las universidades extranjeras y los dobles grados los tienen que añadir los usuarios. Sin freno, el catálogo se llenaría de duplicados y de basura.

## Decisión

1. **Añaden las cuentas reales** (Google o email), no las anónimas. Lo exige la base de datos (`es_cuenta_real`), no solo la interfaz.
2. **Se añade dentro de la ventana del catálogo**, en el nivel en el que se está: una universidad en la búsqueda, un grado en su universidad, una asignatura en su grado.
3. **Primero, «¿Te refieres a…?».** Mientras se escribe salen hasta 5 entradas parecidas, y no se puede añadir hasta haberlas cargado. El parecido lo mide `pg_trgm` sobre el nombre sin tildes ni palabras vacías («Universidad de», «Grado en»). El corte es **0,35**, medido con los datos del RUCT: entran «Univ. Politecnica Madrid» (0,79), «Calculo 1» (0,80) y «Base de datos» (0,77), y se quedan fuera «Oxford» (0,07) o «Gastronomía» (0,14). Las universidades también se comparan por siglas, y las asignaturas, por código.
4. **El mismo nombre no se repite** dentro de su nivel, sin distinguir tildes ni mayúsculas. El código sí: solo sirve para sugerir. A un grado se le quita «Grado en» al guardarlo, como a los del RUCT, para que «Grado en Física» y «Física» sean el mismo; «Doble grado en…» se queda.
5. **Queda «sin verificar»**, y se ve en cada lista y en su página. Nadie puede verificar lo suyo: los permisos de escritura son por columna.
6. **Se guarda quién la añadió**, para el límite y para moderar, pero no se puede leer desde la API. Si borra su cuenta, la entrada se queda sin autor.
7. **Como mucho, 100 entradas por persona en 24 horas:** de sobra para un grado entero, y un freno al spam.

## Consecuencias

- Quien se equivoca no puede corregir ni borrar lo que añadió: lo hará el moderador (#21).
- Si alguien añade una universidad que después entra en el RUCT con el mismo nombre, el seed la convierte en la oficial en vez de duplicarla.
- Los índices de similitud casi no se notan con el tamaño actual (la consulta más cara tarda unos 40 ms en local); están para cuando haya muchas asignaturas.
- `pg_trgm` no sabe que «ADE» es «Administración y Dirección de Empresas»: las abreviaturas de grados no se sugieren.
