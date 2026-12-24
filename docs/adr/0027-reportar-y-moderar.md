# ADR-0027 · Reportar plantillas y moderar

- **Estado:** Aceptado
- **Fecha:** 2026-12-24
- **Issue:** #21
- **Concreta:** ADR-0009, ADR-0023, ADR-0026

## Contexto

Cualquiera con cuenta publica plantillas y añade entradas al catálogo. Faltaba cómo avisar de lo que está mal y quién lo quita.

## Decisión

1. **El rol es una tabla, `moderadores`**, que solo se edita a mano desde la base de datos. No va en el token de sesión, que puede ir atrasado: quitar el rol tiene efecto al momento.
2. **Lo comprueban la base de datos y el servidor.** En el catálogo, con políticas RLS; en los reportes y las plantillas, con funciones que miran `es_moderador()`. No hay política de lectura de `plantillas` para moderadores: la aplicación cuenta con que de esa tabla a cada uno solo le llegan las suyas.
3. **Reporta cualquiera, también con cuenta anónima.** Sin sesión, se crea una al enviar, como al guardar un semestre (ADR-0002), con su CAPTCHA. Un reporte por persona y plantilla, y como mucho 10 por hora.
4. **El moderador no ve quién ha reportado.** Se guarda solo para los límites.
5. **Lo que retira un moderador tiene su propia marca, `moderada_en`**, aparte de la del autor. El autor la ve como «retirada por moderación» y no puede volver a publicarla, ni con una versión nueva. El moderador sí puede deshacerlo.
6. **Descartar** resuelve solo los reportes que el moderador tenía delante: uno que llegue mientras tanto sigue pendiente.
7. **Del catálogo, un moderador verifica o rechaza.** Rechazar borra la entrada, y solo si está sin verificar y no se usa: ni un grado con asignaturas, ni una asignatura con plantillas publicadas. Las plantillas retiradas, también las que retiró su autor, se borran con ella: si no, bastaría con retirar la propia para que una entrada basura no se pudiera quitar.
8. **El panel, `/moderacion`, no existe para los demás** (404). El moderador tiene el acceso arriba a la derecha en todas las páginas, junto a la cuenta, que ahora la ve ahí todo el mundo. Los reportes pendientes salen también en la página de la plantilla, solo para el moderador: ahí se decide viendo lo reportado, y se vuelve al panel.

## Consecuencias

- Para que una plantilla entre en el panel, alguien tiene que reportarla. El moderador también puede.
- Quien ya reportó una plantilla no puede volver a hacerlo, aunque salga una versión nueva.
- El autor puede publicar otra vez lo mismo para otro curso: habría que retirarla también. No hay bloqueo de cuentas.
- Una entrada con una errata no se puede corregir desde el panel, solo verificar o rechazar.
- No hay avisos: el moderador tiene que entrar a mirar, y el autor se entera en su cuenta.

## Dar de alta a un moderador

Tiene que haber entrado antes con su cuenta. En el editor SQL de Supabase:

```sql
insert into public.moderadores (usuario_id)
select id from auth.users where email = '<su email>';
```
