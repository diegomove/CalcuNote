# Architecture Decision Records (ADR)

Un **ADR** es un documento breve que registra **una** decisión importante: el contexto en que se tomó, las opciones consideradas, la decisión y sus consecuencias.

**Para qué sirve:** dentro de seis meses nadie (ni tú) recordará _por qué_ se eligió JSONB en lugar de tablas, o por qué no se redondean las notas. El ADR responde a eso sin tener que reconstruir la conversación.

**Reglas:**

- Un ADR aceptado **no se edita**. Si la decisión cambia, se escribe un ADR nuevo que **sustituye** al anterior, y en el antiguo se cambia el estado a "Sustituido por ADR-XXXX".
- Numeración secuencial, con nombres de fichero `NNNN-titulo-en-kebab-case.md`.

## Índice

| #                                                                 | Decisión                                                          | Estado                     |
| ----------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------- |
| [0001](0001-registrar-decisiones-con-adrs.md)                     | Registrar decisiones con ADRs                                     | Aceptado                   |
| [0002](0002-supabase-ue-con-cuentas-anonimas.md)                  | Supabase (UE) como backend, con cuentas anónimas convertibles     | Aceptado                   |
| [0003](0003-stack-frontend-nextjs.md)                             | Stack frontend: Next.js + TypeScript + Tailwind + shadcn/ui       | Aceptado                   |
| [0004](0004-server-actions-zod-rls-y-capas.md)                    | Server Actions + Zod + RLS, y arquitectura por capas              | Aceptado                   |
| [0005](0005-arbol-de-componentes-en-jsonb.md)                     | Árbol de componentes en JSONB con ids estables                    | Aceptado                   |
| [0006](0006-plantillas-versionadas-y-copias.md)                   | Plantillas versionadas inmutables y copias independientes         | Aceptado                   |
| [0007](0007-modelo-de-calculo.md)                                 | Modelo de cálculo de notas                                        | Aceptado                   |
| [0008](0008-escalas-numericas-y-normalizacion.md)                 | Escalas numéricas lineales y normalización a 0–10                 | Aceptado                   |
| [0009](0009-catalogo-hibrido-ruct.md)                             | Catálogo híbrido: RUCT + entradas de usuarios con deduplicación   | Aceptado                   |
| [0010](0010-flujo-git-main-staging.md)                            | Flujo Git con `main` y `staging`                                  | Aceptado                   |
| [0011](0011-observabilidad-y-consentimiento.md)                   | Sentry + PostHog (UE) con banner de consentimiento                | Aceptado                   |
| [0012](0012-direccion-visual-cobalto.md)                          | Dirección visual "Cobalto"                                        | Sustituido por 0014 y 0015 |
| [0013](0013-aclaraciones-del-calculo-y-opciones-de-evaluacion.md) | Aclaraciones del cálculo y opciones de evaluación                 | Aceptado                   |
| [0014](0014-tipografia-chivo-y-chivo-mono.md)                     | Tipografía: Chivo y Chivo Mono                                    | Aceptado                   |
| [0015](0015-paneles-de-asignatura-y-paleta-grafito.md)            | Paneles de asignatura y paleta Grafito                            | Aceptado                   |
| [0016](0016-editor-en-ventana-y-autoguardado-de-notas.md)         | Editor de asignatura en ventana emergente y autoguardado de notas | Aceptado                   |
| [0018](0018-bloqueo-optimista.md)                                 | Bloqueo optimista: notas que se juntan y estructura que avisa     | Aceptado                   |
| [0019](0019-cuenta-real-con-google.md)                            | Cuenta real con Google, alias y traspaso                          | Aceptado                   |
| [0020](0020-email-captcha-y-limites.md)                           | Entrar con el email, CAPTCHA y límites                            | Aceptado                   |
| [0021](0021-limpieza-cuentas-anonimas.md)                         | Limpieza de cuentas anónimas inactivas                            | Aceptado                   |
| [0022](0022-catalogo-desde-el-ruct.md)                            | Catálogo cargado desde la web del RUCT                            | Aceptado                   |
| [0023](0023-anadir-al-catalogo.md)                                | Añadir al catálogo lo que falta                                   | Aceptado                   |
| [0024](0024-publicar-plantillas.md)                               | Publicar una asignatura como plantilla                            | Aceptado                   |
| [0025](0025-buscar-y-copiar-plantillas.md)                        | Buscar plantillas y copiarlas a un semestre                       | Aceptado                   |
| [0026](0026-versiones-y-retirar-plantillas.md)                    | Versiones nuevas y retirar plantillas                             | Aceptado                   |
| [0027](0027-reportar-y-moderar.md)                                | Reportar plantillas y moderar                                     | Aceptado                   |
| [0028](0028-propuestas-de-cambio.md)                              | Propuestas de cambio a plantillas de otros                        | Aceptado                   |
| [0029](0029-errores-en-sentry.md)                                 | Qué se envía a Sentry y qué no                                    | Aceptado                   |
| [0030](0030-analitica-y-aviso-de-cookies.md)                      | Qué se mide y cómo se pide permiso                                | Aceptado                   |
| [0031](0031-exportar-y-borrar-cuenta.md)                          | Descargar los datos y borrar la cuenta                            | Aceptado                   |
| [0032](0032-seguridad-y-accesibilidad.md)                         | Revisión de seguridad y accesibilidad                             | Aceptado                   |
| [0033](0033-copias-y-pausa.md)                                    | Copias de seguridad y pausa del plan gratuito                     | Aceptado                   |
| [0034](0034-un-solo-proyecto-de-supabase.md)                      | Un solo proyecto de Supabase en la nube                           | Aceptado                   |
