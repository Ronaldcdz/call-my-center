# Plan de ejecución autónoma

Cómo construir la app completa de una corrida, sin supervisión. Este archivo es la memoria de la corrida: se marca cada casilla al terminarla, para poder seguir después de una pausa.

**Leer antes de empezar:** `docs/plan.md` (reglas de pago y alcance) y el diseño aprobado. El enlace al diseño, la tarifa real y las conversaciones originales están en la carpeta local `privado/`, fuera de git. El artifact del diseño manda sobre la copia local en `docs/diseno-movil/`, que tampoco se sube.

## Antes de salir (con el dueño)

| # | Qué | Si no responde |
| --- | --- | --- |
| 1 | Supabase: **elegido el 23-12-2026**. Se entra con **Google**. El proyecto está creado; falta la llave de Google (`docs/google.md`) | Se construye y prueba con Supabase local; sin cuenta, la app funciona completa |
| 2 | Repo en GitHub (privado) y permiso para hacer push | Solo commits locales |
| 3 | Conectar el repo en Vercel, una sola vez | Se entrega compilada, sin publicar |
| 4 | Nombre de la app y dirección | "Call my center" (23-12-2026) |
| 5 | Diseño, celular y computadora | **Aprobado el 23-12-2026** |
| 6 | Lo que la primera usuaria aún no confirma: meses de cada horario y fechas de cobro | Se usan los supuestos de abajo, marcados en la app y en el informe final |

## Supuestos si faltan respuestas

- El tiempo de más se descuenta a la tarifa de ese día (en un día doble, al doble).
- El ahorro en una pausa no compensa el exceso en otra (lunch corto no cubre breaks largos).
- AFP y SFS se calculan sobre regulares, feriado sin trabajar y vacaciones, no sobre lo pagado al doble. El impuesto se proyecta con 26 cobros al año.
- El permiso de dispo es proporcional a las horas trabajadas y se redondea al minuto.
- Las quincenas nuevas se proponen de 14 días a partir del 5 al 18 de diciembre (cobro el 28), marcadas "por confirmar", y se pueden editar sin perder días.
- El horario es de lunes a viernes: de 9:00 a 6:00 mientras Nueva York está en horario de invierno, y de 8:00 a 5:00 en verano. Se puede cambiar por día.

Cada supuesto vive en un solo lugar del código y tiene su prueba, para cambiarlo sin tocar lo demás.

## Reglas de la corrida

1. No detenerse a preguntar. Ante una duda, elegir lo más simple que cumpla `docs/plan.md` y anotarlo en `docs/decisions/` con las opciones y el porqué.
2. Detenerse solo si falta un acceso, si algo cuesta dinero, o si una acción afectaría algo fuera de esta carpeta, del repo o del proyecto de Vercel de esta app.
3. Una fase no se marca hasta que `bun run check` pasa. No saltar, borrar ni aflojar pruebas para que pase.
4. Si algo falla tres veces por la misma causa, anotarlo en "Pendientes", seguir con lo que no dependa de eso y volver al final.
5. Commits pequeños con Conventional Commits, en inglés, con el trailer `AI:`. Textos de la app en español.
6. Nada privado en el repo: ni audios, ni transcripciones, ni la captura, ni la carta. La tarifa real la escribe cada persona en Ajustes; aquí los ejemplos y las pruebas usan una tarifa inventada. Los casos con la tarifa real se prueban solo en la máquina local (`privado/`).
7. No cambiar Notion ni compartir nada con nadie.
8. Todo diseño nuevo se agrega al artifact del diseño, en una pestaña aparte (pedido el 23-12-2026).

## Fases

`bun run check` = lint + tipos + pruebas unitarias + compilación + pruebas de extremo a extremo.

- [x] **1. Base.** Vue 3, Vite, TypeScript estricto, Nuxt UI, Tailwind, ESLint, Prettier, commitlint, husky, Vitest, Playwright, CI, `CLAUDE.md`, README. *Listo cuando:* `bun run check` pasa con una pantalla vacía.
- [x] **2. Cálculos.** Funciones puras, minutos enteros y centavos. Incluye el estimado de AFP, SFS e ISR con las escalas de 2026 y 2027 de `docs/plan.md`. *Listo cuando:* pasan todos los casos de "Casos de pago".
- [x] **3. Datos.** Dexie sobre IndexedDB, versiones del esquema, tarifa con fecha de vigencia, descargar e importar en JSON. *Listo cuando:* restaurar una copia en un navegador vacío deja los mismos totales.
- [x] **4. Pantallas móviles.** Hoy, Agregar, Quincena y Ajustes según el diseño, ya funcionando: guardar, editar, borrar con deshacer, cambiar de día y de quincena, agregar fechas de cobro. *Listo cuando:* no queda ningún botón sin función.
- [x] **5. Primer uso.** Pide tarifa, horario y fechas; estados vacíos y de error; sin datos de ejemplo. *Listo cuando:* se llega de cero al primer día registrado en una prueba automática.
- [x] **6. Sin internet.** Service worker con toda la app guardada, instalable, aviso de versión nueva sin perder lo escrito, almacenamiento persistente, y guía para agregarla al inicio del iPhone **antes** de meter datos. *Listo cuando:* una prueba corta la red, recarga, registra un día y lo encuentra después.
- [x] **7. Computadora.** Según la página "Computadora" del artifact: dinero siempre a la izquierda, semana completa al centro, y a la derecha el día o el formulario, con vista previa en la semana. La semana se alarga si hay horas fuera del turno. Se usa también con teclado. *Listo cuando:* las pruebas pasan en 390, 768 y 1280 px sin desbordes.
- [x] **8. Calidad.** Accesibilidad (axe, teclado, contraste), Chromium y WebKit con medidas de iPhone, capturas de cada pantalla comparadas con el diseño, `/code-review` y corrección de lo encontrado.
- [x] **9. Publicar.** Push, CI en verde, Vercel. *Listo cuando:* la prueba sin internet pasa contra la dirección publicada.
- [x] **10. Cuentas y sincronización** (Supabase, aprobado). Cuenta opcional; sin ella la app sigue igual. Migraciones en el repo, RLS en todas las tablas, cola de cambios pendientes con reintentos, borrados que también se sincronizan, y cada break, lunch y nota como registro propio. Desarrollar y probar contra Supabase local en Docker. *Listo cuando:* dos navegadores terminan con los mismos datos, también si uno estuvo sin internet y si ambos cambiaron el mismo día; entrar por primera vez sube lo guardado sin duplicar; una cuenta no puede leer ni cambiar datos de otra; y todo lo demás pasa sin iniciar sesión.
- [x] **11. Entrega.** Guía corta para la usuaria, informe para el dueño: qué se hizo, decisiones, supuestos por confirmar, pendientes y cómo está armada por dentro.

## Casos de pago (deben pasar como pruebas)

Turno de 9:00 a 6:00, con una tarifa inventada de RD$240 la hora y RD$480 en día no agendado o feriado.

| Caso | Horas pagadas | Sin descuentos | Con descuentos |
| --- | --- | --- | --- |
| Día normal: lunch 60, breaks 15 y 15, dispo 20 | 8 h | 1,920 | 1,920 |
| Lunch 70 y dispo 25 | 7 h 45 min | 1,920 | 1,860 |
| Breaks de 15 y 20 | 7 h 55 min | 1,920 | 1,900 |
| Breaks de 20 y 10 | 8 h | 1,920 | 1,920 |
| Lunch de 45 | 8 h 15 min | 1,980 | 1,980 |
| Feriado sin trabajar | 8 h | 1,920 | 1,920 |
| VTO de 1 h | 7 h | 1,680 | 1,680 |
| UPVTO | 0 | 0 | 0 |
| Vacaciones | 8 h | 1,920 | 1,920 |
| 4 h en día no agendado | 4 h | 1,920 | 1,920 |
| Día normal más 2 h extra entre semana | 10 h | 2,400 | 2,400 |
| 8 h trabajadas en feriado | 8 h | 3,840 | 3,840 |
| Meeting de 30 min | sin cambio | sin cambio | sin cambio |
| Quincena del diseño (5 al 18 de diciembre) | 74 h 30 min | 18,960 | 18,840 |

El estimado de AFP, SFS e impuesto se prueba con las dos escalas (2026 y 2027). El ejemplo aprobado, que usa la tarifa real, se comprueba al centavo solo en la máquina local.

Además: tomar menos break o dispo no suma, el horario cambia solo el 14-03-2027 y el 07-11-2027, turno que cruza medianoche, cambio de tarifa a mitad de año y quincenas de 14 y de 15 días.

## Lo que ninguna prueba automática cubre

- Instalarla y usarla sin internet en el iPhone de la primera usuaria.
- Que el total coincida con una quincena ya cobrada.

## Pendientes

Estado al 23-12-2026: **terminada y publicada.** La evidencia de cada fase está en `docs/informe.md`.

- Llave de Google: la crea el dueño al final. Los pasos están en `docs/google.md`.
- Pantallas nuevas (primer uso, cuenta, copias, instalación): están en la pestaña "Pantallas nuevas" del artifact del diseño, por si el dueño quiere cambiarlas.
- La primera usuaria: confirmar los meses de cada horario y comparar el total con una quincena ya cobrada.
