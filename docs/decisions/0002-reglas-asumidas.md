# 0002. Reglas que se asumieron

23-12-2026. El 28-12-2026 la primera usuaria confirmó o corrigió las de pausas, dispo, feriados y fechas; falta compararlas con un volante de pago. Cada regla vive en un solo lugar y tiene su prueba.

| Regla | Dónde se cambia |
| --- | --- |
| El lunch y la dispo de más se descuentan a la tarifa normal, también en un día doble. El break de más no se descuenta: afecta el attendance | `payForDay`, en `src/domain/pay.ts` |
| Ahorrar en una pausa no compensa pasarse en otra | `payForDay` |
| Un lunch más corto que lo permitido se paga; break y dispo sin usar no suman | `payForDay` |
| Una hora extra de más de 4 h en un día no agendado trae un lunch sin pago, que se puede cambiar o quitar | `withLunch`, en `src/domain/edit.ts` |
| Un VTO encima de una pausa la anula: ese tiempo ya no se paga | `payForDay` |
| El dispo que toca es proporcional a lo trabajado (20 min por 8 h, extra incluida), redondeado al minuto | `payForDay` |
| Un feriado sin trabajar paga un día normal; trabajado, doble | `payForDay` |
| Un feriado que cae en un día no agendado no suma nada si no se trabajó. En un feriado, toda hora extra es doble | `payForDay` |
| Vacaciones, feriado sin trabajar y UPVTO valen el turno habitual que había al anotarlos, aunque el horario cambie después | `usualStart` y `usualEnd` de cada día |
| Los feriados del país no suman hasta confirmar si se trabajaron. Lo que se anote ese día se paga doble, y se puede quitar con "Es feriado" | `blankDay`, en `src/domain/edit.ts` |
| El 16 de agosto no se mueve en los años en que empieza un período presidencial (2028, 2032…) | `src/domain/holidays.ts` |
| Unas vacaciones de varios días solo cuentan los días agendados. Los feriados del país se marcan como feriado, sin gastar vacaciones, y no cambian los días que ya tienen algo anotado | `planVacation`, en `src/domain/vacation.ts` |
| Las pausas de siempre son break a las 2 h 30 min, lunch a las 4 h 30 min y break a las 7 h de entrar. Un turno de hasta 4 h no lleva lunch | `usualPauses`, en `src/domain/schedule.ts` |
| Un día agendado no suma hasta que se anota algo o se toca "Anotar mi turno". Lo primero que se anota trae el turno y sus pausas de siempre | `startingPoint`, en `src/domain/edit.ts` |
| Al anotar una pausa que choca con una de siempre, la de siempre se mueve al hueco libre más cercano | `settle`, en `src/domain/edit.ts` |
| AFP y SFS se calculan sobre regulares, feriado sin trabajar y vacaciones, no sobre las extras ni lo pagado al doble | `src/domain/taxes.ts` |
| El ISR se calcula sobre todo lo ganado, con 26 cobros al año. La escala es la del año del cobro | `src/domain/taxes.ts` |
| Los topes mensuales de AFP y SFS se llevan a la quincena con 12/26 | `src/domain/taxes.ts` |
| Sin fechas puestas, las quincenas son de 14 días, contadas desde la del 5 al 18-12-2026, y se cobran 10 días después | `src/domain/periods.ts` |

Una tarifa nueva puede valer desde una fecha (lo anterior queda igual) o para todos los días (cuando estaba mal escrita). Si el doble era justo 2 veces la normal, se ajusta solo.
