# ADR-0001 · Registrar decisiones con ADRs

- **Estado:** Aceptado
- **Fecha:** 2026-12-19

## Contexto

CalcuNote es un proyecto de aprendizaje que se quiere construir "bien hecho". Muchas decisiones se toman en conversaciones y se olvidan. Sin registro escrito, dentro de unos meses no sabremos por qué el código es como es, y cualquier cambio corre el riesgo de deshacer una decisión meditada.

## Decisión

Toda decisión de arquitectura, de producto con impacto técnico o de flujo de trabajo se registra como un ADR en `docs/adr/`, con contexto, opciones, decisión y consecuencias. El vocabulario del dominio se mantiene en `CONTEXT.md`.

## Consecuencias

- Hay que dedicar unos minutos extra por decisión.
- Los PRs pueden enlazar el ADR que implementan.
- Los ADRs aceptados no se editan; se sustituyen por otros nuevos.
