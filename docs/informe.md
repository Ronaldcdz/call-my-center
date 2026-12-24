# Informe de la corrida

23-12-2026. La app está en https://call-my-center.vercel.app. Funciona completa sin cuenta. Lo único apagado es entrar con Google, hasta que se ponga la llave ([google.md](google.md)).

## Qué se comprobó

| Fase | Evidencia |
| --- | --- |
| 1. Base | `bun run check` termina con código 0, y el mismo grupo de pruebas pasa en GitHub |
| 2. Cálculos | `tests/unit/pay.test.ts` tiene cada fila de "Casos de pago"; `taxes.test.ts`, las escalas de 2026 y 2027 |
| 3. Datos | `money.spec.ts`: descargar la copia, borrar todo y restaurarla deja el mismo total |
| 4. Pantallas móviles | `day.spec.ts` y `money.spec.ts`, en WebKit con medidas de iPhone: guardar, cambiar, borrar, deshacer, moverse de día y de quincena, fechas de cobro |
| 5. Primer uso | `first-use.spec.ts`: de cero al primer día anotado |
| 6. Sin internet | `offline.spec.ts`: corta la red, recarga, anota un día y lo encuentra. `update.spec.ts`: la versión nueva no pierde lo escrito |
| 7. Computadora | `quality.spec.ts`: sin desbordes a 390, 768 y 1280 px, y uso con teclado |
| 8. Calidad | axe sin fallas en todas las pantallas; capturas comparadas con el diseño; `/code-review` encontró 15 problemas y los 15 están corregidos |
| 9. Publicar | `offline.spec.ts` pasa contra la dirección publicada |
| 10. Cuentas | `tests/sync` y `account.spec.ts`, con usuarios de prueba en Supabase local: dos equipos, uno sin internet, el mismo día, borrar, y una cuenta que no puede ver ni tocar otra |
| 11. Entrega | Este informe, [guia.md](guia.md) y [google.md](google.md) |

Entrar con Google se probó con las respuestas de Google simuladas. Falta probarlo con la llave real.

## Lo que decidí y se puede cambiar

- **Reglas de pago:** la lista completa, con el lugar de cada una, está en [0002](decisions/0002-reglas-asumidas.md).
- **Un día agendado no suma solo.** Hay que tocar "Anotar mi turno" o agregar algo.
- **Primer uso:** en iPhone empieza por agregarla al inicio; luego pago, horario y fechas.
- **Tarifa nueva:** la app pregunta si vale desde un día o para todos.
- **Copias:** importar reemplaza todo, con aviso y Deshacer.
- **Cuenta:** salir quita los datos del equipo; borrar la cuenta los deja en el equipo.
- **No estaba en el diseño:** flechas de semana en el celular, "Volver a hoy", "Es feriado", "Anotar mi turno" y la página de privacidad.

## Falta

1. Poner la llave de Google.
2. Confirmar con la primera usuaria los meses de cada horario y sus fechas de cobro.
3. Comparar una quincena ya cobrada con lo que dice la app, y el estimado de AFP, SFS e ISR con un volante.
4. Instalarla y usarla sin internet en un iPhone de verdad.

El plan gratis de Supabase pausa el proyecto tras una semana sin uso. La app sigue funcionando en cada equipo; para volver a sincronizar hay que reactivarlo en su panel.
