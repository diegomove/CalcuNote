# ADR-0022 · Catálogo cargado desde la web del RUCT

- **Estado:** Aceptado
- **Fecha:** 2026-12-23
- **Issue:** #16
- **Concreta:** ADR-0009

## Contexto

ADR-0009 pedía investigar en qué formato publica sus datos el RUCT antes de decidir entre cargarlos o ir al plan B (universidades a mano). Resultado, a 2026-12-23:

- **Formato:** no hemos encontrado descarga en bloque ni API. La [web de consulta](https://www.educacion.gob.es/ruct/consultaestudios?actual=estudios) devuelve tablas HTML de 25 filas y obliga a filtrar por universidad. Cada universidad y cada título tienen un código oficial.
- **Licencia:** las [condiciones de reutilización del ministerio](https://www.ciencia.gob.es/Ministerio/Estadisticas/ReutilizacionDatos.html) permiten el uso comercial y no comercial si se cita la fuente, no se desnaturaliza la información y no se sugiere que el ministerio nos respalda. Son condiciones generales: no nombran al RUCT.
- **Datos:** 3.539 títulos de grado vigentes, 597 a extinguir y 120 extinguidos (cada título conjunto cuenta una vez por universidad). No hemos encontrado dobles grados marcados como tales.

## Decisión

1. **Se carga el RUCT**, no hace falta el plan B. `npm run catalogo:actualizar` (`scripts/ruct.ts`) lee la web y genera `supabase/seed.sql`, que se guarda en el repo. Si faltan filas o cambia el formato, falla sin escribir nada.
2. **Entran los títulos vigentes y los «a extinguir»**, que pueden tener alumnos todavía. Los extinguidos, no. Tampoco las universidades sin ningún grado.
3. **Una entrada por nombre y universidad**, sin distinguir tildes ni mayúsculas, con todos sus códigos: el estudiante no tiene por qué saber si está en el plan antiguo o en el nuevo.
4. **Los grados conjuntos aparecen en cada una de sus universidades.**
5. **La fuente y la fecha de consulta se citan** al pie del catálogo.
6. **El catálogo nunca es obligatorio.** No tiene relación con las carreras ni las asignaturas de los usuarios, que siguen siendo texto libre: la app sirve igual para una FP o unas clases particulares. Solo organiza la librería de plantillas, que en el MVP es universitaria. Si hay demanda, se podrá añadir un tipo de centro.
7. **La búsqueda vive en la base de datos** (`buscar_universidades`, `buscar_grados`): por palabras, sin tildes, y acotando el grado con la universidad («derecho granada»). La búsqueda aproximada con `pg_trgm` llega con el #17.
8. **Las siglas se mantienen a mano** en `scripts/siglas.json`, por código de universidad, porque los listados del RUCT no las traen. Solo sirven para buscar («UPM», «derecho UGR») y tienen que coincidir enteras. Unas mismas siglas pueden ser de varias: «UPV» encuentra la de València y la del País Vasco.
9. **Se busca en una ventana emergente** (decisión del usuario), con resultados mientras se escribe, y dentro de ella se navega de la universidad al grado. Así se podrá abrir desde donde haga falta (#18, #19) sin salir de la página. Las páginas de `/catalogo` siguen existiendo, pintadas en el servidor, para los enlaces de fuera y los buscadores.

## Consecuencias

- El seed es idempotente y **nunca borra**: un grado que desaparece o cambia de nombre en el RUCT deja la entrada antigua, porque de ella pueden colgar plantillas. Al actualizar hay que mirar el diff.
- El seed se carga solo en local y en la CI. A staging y a producción, el workflow de migraciones lleva las tablas pero **no los datos**: se cargan a mano (ver [`docs/migraciones.md`](../migraciones.md)).
- Si la web del ministerio cambia, habrá que adaptar el script. La app no se entera: usa los datos del repo.
