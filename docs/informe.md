# Informe de la corrida

23-12-2026. La app está en https://call-my-center.vercel.app. Funciona completa sin cuenta. Lo único apagado es entrar con Google, hasta que se ponga la llave ([google.md](google.md)).

## Qué se comprobó

| Fase | Listo cuando | Evidencia |
| --- | --- | --- |
| 1. Base | `bun run check` pasa | Termina con código 0, y el mismo grupo de pruebas pasa en GitHub |
| 2. Cálculos | Pasan todos los casos de pago | `pay.test.ts` tiene cada fila de la tabla; `taxes.test.ts`, las escalas de 2026 y 2027; `schedule.test.ts`, los cambios de hora de 2027 y las quincenas de 14 y 15 días |
| 3. Datos | Restaurar en un navegador vacío deja los mismos totales | `data.test.ts`, "restaurar en un navegador vacío", y en la app `money.spec.ts`: descargar, borrar todo y restaurar |
| 4. Pantallas móviles | Ningún botón sin función | `buttons.spec.ts` toca uno por uno los botones y enlaces de 10 pantallas, en celular y computadora, y falla si alguno no hace nada. `day.spec.ts` y `money.spec.ts` comprueban que hagan lo correcto |
| 5. Primer uso | De cero al primer día anotado | `first-use.spec.ts` |
| 6. Sin internet | Corta la red, recarga, anota un día y lo encuentra | `offline.spec.ts`. Además, `update.spec.ts`: la versión nueva no pierde lo escrito |
| 7. Computadora | Sin desbordes a 390, 768 y 1280 px | `quality.spec.ts`, que también prueba el uso con teclado |
| 8. Calidad | (sin criterio escrito) | axe sin fallas; capturas comparadas a ojo con el diseño; `/code-review` encontró 15 problemas y los 15 están corregidos, con prueba |
| 9. Publicar | La prueba sin internet pasa contra lo publicado | `offline.spec.ts` con `APP_URL` |
| 10. Cuentas | Dos navegadores iguales, con uno sin internet y el mismo día | `account.spec.ts`, "dos equipos terminan iguales" |
| | La primera vez sube sin duplicar | `sync.test.ts`, "la primera vez sube lo guardado" y "no queda con dos lunch" |
| | Una cuenta no toca otra | `sync.test.ts`, "cada quien ve solo lo suyo" |
| | Todo lo demás pasa sin entrar | El resto de las pruebas corre sin cuenta |
| 11. Entrega | (sin criterio escrito) | Este informe, [guia.md](guia.md) y [google.md](google.md) |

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
