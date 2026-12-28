# Plan: app para llevar horas trabajadas en un call center

Estado: aprobado y en construcción desde el 23-12-2026. Los ejemplos usan una tarifa inventada de RD$240 la hora.

## Problema

Quien trabaja por hora en un call center no tiene una forma sencilla de saber cuántas horas pagables lleva y cuánto cobrará en cada quincena.

La app convierte las horas en pesos, por quincena, en el celular y en la computadora. Funciona sin cuenta, y con cuenta sincroniza entre equipos.

## Alcance

**Incluye**
- Tarifa por hora, minutos permitidos de lunch, breaks y dispo, y horario, configurables por persona.
- Quincenas editables: fecha de cobro, desde y hasta. Mientras no haya fechas, la app propone quincenas de 14 días marcadas "por confirmar".
- Registrar un día: entrada, salida, breaks, lunch, dispo, horas extra, vacaciones, VTO, UPVTO, feriados, meetings y notas.
- Total por quincena antes y después de descontar el tiempo de más, con desglose por día.
- Switch opcional para estimar AFP, seguro (SFS) e impuestos (ISR).
- Descargar e importar una copia completa en JSON.
- Cuenta opcional con Google para sincronizar con Supabase.
- Seguir funcionando sin internet después de la primera carga.

**No incluye:** vista de supervisor, integración con sistemas del call center ni lectura automática de la carta de cobros.

## Reglas de pago

| Tema | Regla |
| --- | --- |
| Lunch | Tiene minutos sin pago (60). Si se toma menos, ese tiempo se paga; si se toma más, se descuenta |
| Breaks | Tienen un total al día (30). Se suman: 20 + 10 no descuenta nada; pasarse no se descuenta, pero afecta el attendance |
| Dispo | 20 min por cada 8 h trabajadas, proporcional; el exceso se descuenta |
| Extra en día no agendado | Tarifa doble. Si pasa de 4 h, lleva un lunch sin pago |
| Extra en día agendado | Tarifa normal |
| Feriado trabajado | Tarifa doble |
| Feriado sin trabajar | Se paga como un día normal |
| Fechas de los feriados | Los de República Dominicana, calculados con la Ley 139-97. La app los reconoce; la persona confirma si trabajó. Cada año se comparan con la lista del Ministerio de Trabajo |
| Meeting | Se paga normal; se cuentan los del mes y cuánto duraron |
| Vacaciones | Como hora normal. Se anotan por horas, un día completo o varios días de una vez (hasta 60) |
| VTO | Por horas; no se paga |
| UPVTO | Todo el día; no se paga |

- Exceso (lunch y dispo) = máximo entre 0 y (minutos tomados − minutos permitidos). En breaks y dispo, tomar menos no suma tiempo. En lunch sí.
- El ahorro en una pausa no compensa el exceso en otra.
- Minutos pagables = salida − entrada − VTO − lunch tomado − exceso de dispo.
- Ejemplo: 8:00 a 5:00, lunch de 70 min y dispo de 25. 540 − 60 = 480 min = RD$1,920 antes de descontar. Con 10 min de más en lunch y 5 en dispo: 465 min = 7 h 45 min = RD$1,860.
- El tiempo de más se descuenta a la tarifa normal, también en un día doble.
- Un aumento de tarifa vale desde una fecha: no cambia los días anteriores.
- Un turno puede cruzar medianoche y pertenece al día en que empieza.
- Cálculos en minutos enteros y centavos; se redondea al final.
- El horario cambia solo con la hora de Estados Unidos (segundo domingo de marzo y primer domingo de noviembre).

### AFP, SFS e ISR (estimado)

- El trabajador aporta 2.87 % (AFP) y 3.04 % (SFS) sobre salario ordinario, comisiones y vacaciones; las horas extra van aparte (https://tss.gob.do/preguntas-frecuentes/, puntos 13 y 20). Topes desde el 01-02-2026: RD$464,460 y RD$232,230 al mes.
- ISR 2026, anual: exento hasta 416,220; 15 % hasta 624,329; 31,216 + 20 % hasta 867,123; 79,776 + 25 % en adelante (https://dgii.gov.do/cicloContribuyente/obligacionesTributarias/principalesImpuestos/Paginas/impuestoSobreRenta.aspx).
- ISR desde el 01-01-2027 (Ley 30-26), anual: exento hasta 480,000; 15 % hasta 685,000; 30,750 + 20 % hasta 910,000; 75,750 + 25 % hasta 4,800,000; 1,048,250 + 27 % en adelante. Cinco fuentes secundarias coinciden; falta verlo en una página de la DGII.
- El ISR se calcula después de restar AFP y SFS (https://siemprealdia.co/republica-dominicana/derecho-laboral/como-calcular-el-isr-de-un-empleado/). La escala se elige por la fecha de cobro.
- Sin fuente: cómo se retiene el ISR cuando se cobra cada 14 días, y si lo pagado al doble cuenta para AFP y SFS. Un volante de pago lo aclara.

## Datos y cuenta

- La app guarda siempre primero en el navegador (IndexedDB) y Supabase recibe los cambios después. Con cuenta o sin ella se usa el mismo código.
- Al entrar por primera vez, lo guardado en ese navegador se sube sin duplicar ni borrar nada.
- Cada persona solo puede leer y cambiar sus filas (RLS en todas las tablas).
- Safari puede borrar los datos de una página tras 7 días sin abrirla; una app agregada a la pantalla de inicio está exenta (https://webkit.org/tracking-prevention/). La app lo avisa y guía para agregarla **antes** de anotar nada, porque Safari y la app del inicio guardan los datos por separado.
- El plan gratis de Supabase se pausa tras una semana sin uso y no hace copias automáticas (https://supabase.com/pricing).
- Se puede borrar la cuenta con todos sus datos.

## Arquitectura

Vue 3 + Vite + TypeScript estricto, Nuxt UI + Tailwind, Dexie sobre IndexedDB, Zod, Supabase (Postgres, cuentas y RLS), vite-plugin-pwa, Vitest y Playwright. Sitio estático en Vercel. Bun como gestor de paquetes.

Capas: `domain` (cálculos puros) ← `data` (IndexedDB) ← `sync` (Supabase) y `ui` (pantallas).

**El MVP está terminado cuando** la primera usuaria puede registrar una quincena completa, el total coincide con el de una quincena ya cobrada, y ve sus datos en el celular y en la computadora.
