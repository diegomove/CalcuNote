# ADR-0015 · Paneles de asignatura y paleta Grafito

- **Estado:** Aceptado (provisional en lo visual: se revisará sobre la muestra real)
- **Fecha:** 2026-12-20
- **Sustituye:** la parte visual de [ADR-0012](0012-direccion-visual-cobalto.md). Sigue vigente la tipografía de [ADR-0014](0014-tipografia-chivo-y-chivo-mono.md).

## Contexto

La primera muestra de Cobalto (tarjeta redondeada, pastillas de color, avisos con icono, nota enorme con datos alrededor) se percibía como diseño generado por IA. Le siguieron varios prototipos. De ellos salieron cuatro aprendizajes:

1. **No mostrar información derivable.** El porcentaje evaluado o "te faltan 0,92 para el 5" se deducen de lo que ya se ve. Solo se explica lo que no es obvio, como un tope por no llegar a un mínimo.
2. **Varias asignaturas a la vista**, cada una en su panel plegable, inspirado en cómo otras apps de notas permiten trabajar con varias a la vez.
3. **Dos colores saturados casi complementarios (cobalto y amarillo) vibran**, y el amarillo se lee como "aviso".
4. **La animación solo tiene sentido como respuesta a lo que hace el usuario.**

## Decisión

### Estructura

- La vista principal es una **rejilla de paneles**, uno por asignatura, con alturas distintas según su contenido.
- Cada panel tiene **la tira de componentes como borde superior**, a sangre. Cada trozo es tan ancho como lo que pesa en la nota final y lleva su nota dentro.
- Debajo de la tira van **el nombre y la nota**. Al pulsar, el panel se **despliega** con un campo por componente. Puede haber varios abiertos a la vez.
- **Los huecos muestran la nota necesaria** en un tono más claro y con peso normal. Tus notas van en negro y negrita. En la tira, lo pendiente va en gris claro con la nota necesaria en azul, sin trama: los dos tonos bastan para distinguirlo.
- **Sin tarjetas decorativas, pastillas ni avisos con icono.** Solo hay texto de explicación cuando la nota no se deduce de lo visible, como en un tope o cuando ya no se puede aprobar.

### Color: paleta Grafito

- Base neutra blanca. **Lo evaluado va en grafito** (casi negro) y **lo pendiente en azul**: el único color de la pantalla marca lo que el alumno tiene que conseguir.
- **El rojo** se reserva para cuando ya no se puede aprobar, y siempre va acompañado de texto.
- El tema oscuro sigue la preferencia del sistema y usa la misma lógica con tonos aclarados.
- El contraste AA de cada pareja se comprueba en `src/styles/tokens.test.ts`.

### Movimiento

- Solo se anima lo que responde al usuario: desplegar un panel, el cambio de un trozo de la tira al escribir una nota y el `hover`/foco de lo que se puede pulsar.
- **Duraciones de 120 a 220 ms**, con una curva que frena al final. Los números cambian al instante.
- **Con "reducir movimiento"** activado en el sistema, las duraciones pasan a 0.
- Nada se anima al cargar ni al hacer scroll.

## Consecuencias

- Los componentes de la primera muestra que no encajan (chip, aviso con icono, barra apilada suelta) se retiran. Se recuperarán si una pantalla los necesita de verdad.
- **El chip de estado** (aprobado, en riesgo, suspenso) **queda pendiente** de la pantalla de detalle de asignatura. En el panel, el estado solo se marca cuando ya no se puede aprobar: la nota en rojo con su motivo en texto.
- Los componentes de React deben **actualizar los elementos existentes**, con `key` estables, en vez de volver a montarlos. Si se vuelven a montar, las transiciones no se ven.
- La paleta es provisional: el usuario la revisará sobre la muestra real (`/muestra`), y cambiarla solo afecta a `src/styles/tokens.css`.
