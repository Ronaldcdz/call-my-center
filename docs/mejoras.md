# Posibles mejoras

Ideas anotadas, sin empezar. Al hacer una, se pasa a `plan.md` y se borra de aquí.

## Horas habladas pagadas

*Pedida por Ronald el 27-12-2026.* Opción para anotar las horas habladas (tiempo en llamada) que se pagan, para quienes cobran así.

Por decidir:

- ¿Reemplazan las horas del turno o se pagan aparte, como un extra?
- ¿Tienen su propia tarifa? ¿Por hora o por minuto?
- ¿Se escribe un total por día o cada llamada?

## Rediseñar la página de inicio

*Pedida por Ronald el 27-12-2026.* Que tenga algo que represente a un call center, con una animación sencilla.

- Primero el diseño, en el artifact de siempre y en pestaña aparte; después el código.
- La animación debe funcionar sin internet, pesar poco y quedarse quieta si el equipo pide menos movimiento.

Por decidir: ¿es la bienvenida (`/bienvenida`, lo que ve quien entra por primera vez), la pantalla Hoy (`/`) o las dos?

## Frecuencia de cobro personalizable

*Pedida por Ronald el 27-12-2026.* Que cada persona elija cada cuánto cobra:

- Un lunes sí y uno no (cada 2 semanas, eligiendo el día).
- Cada quincena.
- Cada mes.
- En fechas específicas.
- Cada 2 semanas con pausas.
- Todas las fechas puestas a mano.

La app llenaría las fechas siguientes sola, y cada una se podría corregir.

Hoy: las fechas se ponen a mano, una por una, y las que faltan se suponen de 14 días (`src/domain/periods.ts`).

Qué toca:

- `periodProblem` no deja pasar de 31 días y los textos dicen "quincena"; con cobro mensual hay que cambiarlos.
- El ISR supone 26 cobros al año, y los topes de AFP y SFS usan 12/26 (`src/domain/taxes.ts`). Deben depender de la frecuencia.
- La frecuencia es un dato nuevo que se guarda y se sincroniza: `types.ts`, `schema.ts`, `remote.ts` y una migración.

Por decidir: ¿qué significa "con pausas"? ¿Saltar un cobro, o semanas que no cuentan?
