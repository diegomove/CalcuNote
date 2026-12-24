# PRD — CalcuNote (MVP)

> Documento de requisitos del producto. Recoge las decisiones tomadas en la sesión de diseño inicial (diciembre 2026).
> Las decisiones técnicas con más detalle están en [`docs/adr/`](./adr/) y el vocabulario del dominio en [`CONTEXT.md`](../CONTEXT.md).

## 1. Problema

Un estudiante universitario quiere saber **qué nota lleva** en cada asignatura y **qué nota necesita** en lo que le queda para aprobar (o llegar a un objetivo). Las guías docentes definen ponderaciones, notas mínimas y topes que hacen el cálculo tedioso y propenso a errores. Hoy se resuelve con hojas de cálculo hechas a mano, una por persona, repitiendo el mismo trabajo que ya hicieron sus compañeros.

## 2. Solución

Una aplicación web (mobile-first, instalable como PWA) en la que el estudiante:

1. Crea **semestres** y añade **asignaturas** a cada uno.
2. Define cada asignatura como un **árbol de componentes** con su ponderación, o la **copia de una librería comunitaria** de plantillas.
3. Introduce sus notas y ve al instante su **nota actual** y la **nota necesaria** en cada hueco pendiente.

## 3. Público

- **Principal:** estudiantes de universidades españolas (escala 0–10, aprobado 5).
- **Secundario:** estudiantes de otros países con escalas numéricas lineales (0–20, 0–100…).
- Interfaz en **castellano**, preparada para traducirse (i18n desde el día 1).

## 4. Alcance del MVP

### 4.1 Cuentas e identidad

- Al entrar se crea automáticamente una **cuenta anónima** (sin registro) y los datos se guardan en el servidor.
- La cuenta anónima puede **convertirse en cuenta real** sin perder datos, con **Google (OAuth)** o **enlace mágico por email**.
- Publicar en la librería **requiere cuenta real**.
- Al registrarse, el usuario elige un **alias público** (modificable). El email nunca se muestra.
- **Borrar cuenta** desde los ajustes: se eliminan todos los datos personales; las plantillas publicadas permanecen **anonimizadas** ("autor eliminado").
- **Exportar datos**: todo en JSON (portabilidad, RGPD), y las carreras, semestres, asignaturas y notas en Excel o CSV ([ADR-0031](./adr/0031-exportar-y-borrar-cuenta.md)).
- Protección: **CAPTCHA invisible** (Cloudflare Turnstile) en la creación de cuentas anónimas y en la petición de enlaces mágicos, y **límite de peticiones** (_rate limiting_) en acciones sensibles (publicar, reportar, pedir email).
- Limpieza periódica de **cuentas anónimas inactivas** (más de 90 días).

### 4.2 Semestres

- Campos: **nombre** (texto libre) y **curso académico** (opcional, p. ej. "2026-27").
- Listado ordenado por **fecha de creación** por defecto, con **reordenación manual** (arrastrar).
- **Media del semestre** = media aritmética **simple** (sin ponderar por créditos) de las notas actuales de sus asignaturas, **normalizadas a 0–10**.
- **Seguimiento de créditos**: "Créditos conseguidos: X de Y" (suma de los créditos de las asignaturas aprobadas).

### 4.3 Asignaturas

- Se crean **a mano** o **copiando una plantilla** de la librería.
- Campos:
  - **nombre**;
  - **código** (opcional, no único; p. ej. "PRO" para Programación). Muchos alumnos conocen las asignaturas por su código, así que se muestra bajo el nombre;
  - **escala** (ver 4.4);
  - **créditos** (opcional, informativo);
  - **nota objetivo** (opcional; por defecto, aprobar);
  - **tope por no cumplir mínimos** (por defecto, el 90 % de la nota de aprobado: 4,5 en 0–10).
- **Árbol de componentes**:
  - El modelo de datos admite profundidad arbitraria; la **interfaz del MVP muestra 2 niveles** (bloque → elementos).
  - Cada componente tiene **nombre**, **peso** (% dentro de su nivel) y **nota mínima** opcional.
  - Las notas se introducen en las **hojas** del árbol.
  - Los pesos de cada nivel deben sumar **al menos 100 %**. Si suman menos, la app no calcula y muestra qué nivel falla, aunque permite guardar. Pueden pasar de 100 % (trabajos para subir nota); la nota final nunca pasa del máximo de la escala ([ADR-0013](./adr/0013-aclaraciones-del-calculo-y-opciones-de-evaluacion.md)).
  - **Opciones de evaluación**: un bloque, o la asignatura entera, puede tener varias opciones de pesos sobre los mismos componentes (p. ej. continua o final). Cuenta **la mejor** para el alumno o **la que escogió**, según la asignatura. Cada opción hereda las notas mínimas, y puede cambiarlas o quitarlas.
  - Acción **"repartir a partes iguales"** entre los hijos de un bloque.
- Una asignatura copiada de la librería es una **copia independiente y editable** que recuerda su **plantilla y versión de origen**.

### 4.4 Escalas de calificación

- Solo escalas **numéricas, lineales y donde más es mejor**.
- Escalas predefinidas: **España 0–10 (aprobado 5)**, **Francia 0–20 (10)**, **Portugal 0–20 (9,5)** y **Sobre 100 (50)**.
- **Escala personalizada**: mínimo, máximo, nota de aprobado y decimales.
- El modelo incluye un campo `tipo` para añadir en el futuro escalas invertidas (Alemania) o de letras (EE. UU.).

### 4.5 Cálculo de notas

Ver [ADR-0007](./adr/0007-modelo-de-calculo.md) y [ADR-0013](./adr/0013-aclaraciones-del-calculo-y-opciones-de-evaluacion.md) para el detalle.

- **Nota actual**: media ponderada recursiva del árbol, contando **0 en los huecos sin nota**.
- **Nota necesaria**: en cada hueco vacío se muestra la nota que hace falta para llegar al objetivo (por defecto, aprobar), suponiendo una nota uniforme en lo pendiente y **respetando las notas mínimas** (algoritmo iterativo).
- **Notas mínimas**: si alguna no se cumple (con el componente ya evaluado del todo), la nota final es `min(media, tope)` y la app explica el motivo ("Suspenso: no alcanzas el mínimo de 4 en el Examen final").
- **Estado**: _aprobada_ (ya no puede bajar del aprobado), _suspensa_ (ya no puede llegar) o _en curso_.
- **Casos límite**:
  - Todo evaluado → no se muestra nota necesaria.
  - Objetivo inalcanzable → "Ni con la nota máxima en lo que falta llegas al 5" y la nota en rojo.
  - Objetivo garantizado → la nota en verde, y los huecos piden el mínimo de la escala. Sin texto aparte (issue #7); el lector de pantalla dice «aprobada» o «suspensa».
- **Sin redondeo**: el aprobado se compara con la nota exacta. Las notas se **muestran truncadas** a los decimales de la escala (4,96 → 4,9), para que lo mostrado nunca contradiga el estado de aprobado o suspenso. Las notas necesarias se muestran **redondeadas hacia arriba** (4,91 → 5,0), para que sacar lo mostrado siempre baste.
- El cálculo se ejecuta en el **navegador** (respuesta instantánea) con un módulo de dominio puro.

### 4.6 Librería comunitaria

- **Catálogo** Universidad → Grado → Asignatura:
  - **Precargado** con datos oficiales del **RUCT** (universidades y grados españoles).
  - Los usuarios pueden **crear entradas** que falten. Antes de crearlas se muestran coincidencias aproximadas ("¿Te refieres a…?", con búsqueda difusa `pg_trgm`).
  - Las entradas creadas por usuarios quedan **sin verificar** hasta que las revisa un moderador.
- **Asignatura del catálogo** (entidad única por grado) ≠ **Plantilla** (una forma concreta de evaluarla, de un autor).
  - Puede haber **varias plantillas** por asignatura, con **curso académico** opcional. Sin grupo ni profesor (ADR-0024).
  - Las plantillas tienen **versiones inmutables** (v1, v2…). El autor puede publicar versiones nuevas.
- **Búsqueda** por nombre **o código** de la asignatura, ordenada por número de usos (copias) y, a igual número, por curso más reciente. Como el código no es único, cada resultado muestra también su grado y universidad.
- **Publicar** una asignatura propia crea una plantilla, o una versión nueva si es tuya. **Nunca se publican notas.**
- **Propuestas de cambio**: quien tiene una copia de la plantilla de otra persona le propone sus cambios; el autor los compara y los acepta (se publica la versión siguiente) o los rechaza (ADR-0028).
- **Moderación mínima**: botón "Reportar" (spam, ofensivo, datos erróneos) y **despublicar** (las copias existentes no se ven afectadas).

### 4.7 Interfaz y experiencia

- **Mobile-first**, responsive y **PWA instalable** (sin modo sin conexión en el MVP).
- **Modo claro y oscuro**, que sigue la preferencia del sistema.
- Accesibilidad **WCAG 2.2 AA**: contraste, teclado, lectores de pantalla. Los estados (aprobado, en riesgo, suspenso) nunca dependen solo del color.
- Dirección visual de **paneles de asignatura** con la paleta Grafito ([ADR-0015](./adr/0015-paneles-de-asignatura-y-paleta-grafito.md)): una tira de componentes proporcional al peso en cada panel, la nota necesaria en los huecos y nada de información derivable. Tipografía Chivo con las notas en Chivo Mono ([ADR-0014](./adr/0014-tipografia-chivo-y-chivo-mono.md)).

### 4.8 Observabilidad y privacidad

- **Sentry** para errores (cliente y servidor), sin datos personales.
- **PostHog (UE)** para la analítica de producto: eventos, embudos y retención, sin notas ni nombres (ADR-0030). Las grabaciones de sesión quedan para después del lanzamiento (#70).
- **Banner de consentimiento** conforme a la AEPD:
  - nada de analítica antes de aceptar;
  - "Rechazar" al mismo nivel que "Aceptar";
  - una sola finalidad, y revocable desde el pie de página.
- Todos los datos alojados en la **UE**.

## 5. Fuera del MVP (fase 2 y posteriores)

- **Propuestas de cambio:** hechas en su forma básica (ADR-0028). Quedan para después mezclar cambios automáticamente, los avisos por email y qué hacer con las plantillas de un autor que abandona la app.
- Aviso de "hay una versión más reciente de la plantilla de origen".
- Modo sin conexión.
- Escalas invertidas y de letras.
- Más idiomas.
- Más de 2 niveles de árbol en la interfaz.

## 6. Pendiente antes del lanzamiento público

- Comprar el **dominio**.
- Configurar el **SMTP** (Resend) para los enlaces mágicos.
- Redactar la **política de privacidad** y la de cookies.

## 7. Limitaciones conocidas

- La **normalización lineal** a 0–10 no refleja diferencias culturales entre escalas (un 14/20 francés no "equivale" exactamente a un 7/10 español).
- **Last-write-wins** al editar una misma asignatura en dos sitios a la vez, mitigado con **bloqueo optimista** (se avisa del conflicto en lugar de sobrescribir).
- Los proyectos gratuitos de Supabase **se pausan** tras 7 días sin actividad (afecta sobre todo a staging).
