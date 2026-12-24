# Call my center

App pública para anotar las horas de un call center y ver cuánto se va a cobrar en la quincena. Funciona sin internet y sin cuenta; la cuenta (Google, con Supabase) solo sincroniza equipos.

- **Qué hace y cómo se paga:** `docs/plan.md`. **Estado y casos de pago:** `docs/ejecucion.md`. **Por qué está así:** `docs/decisions/`.

## Comandos

- `bun run dev`: la app en http://localhost:5173.
- `bun run supabase`: Supabase local en Docker. Hace falta para `test:sync`, `test:e2e` y `check`.
- `bun run check`: todo lo que debe pasar antes de dar algo por terminado.
- `APP_URL=https://call-my-center.vercel.app bunx playwright test`: la prueba sin internet contra lo publicado.

## Cómo está armada

`src/domain` (reglas puras) ← `src/data` (IndexedDB) ← `src/sync` (Supabase) y `src/ui` (Vue). Nada importa hacia la derecha.

- El dinero es entero: centavos × minutos. Solo se divide al mostrar (`src/domain/money.ts`).
- Las horas son minutos desde la medianoche del día al que pertenecen; pasan de 1440 si el turno cruza la medianoche. Las fechas son `YYYY-MM-DD`, sin zona horaria.
- `src/data/db.ts`: no cambiar una versión publicada del esquema; agregar la siguiente con su `upgrade`. Igual con `supabase/migrations`.
- Un campo nuevo en una tabla va en `types.ts`, `schema.ts`, `remote.ts` y una migración.
- La tarifa de cada quien se escribe en la app. En el repo solo hay tarifas inventadas: nunca una real, ni datos personales. Lo privado va en `privado/` o en `*.local.test.ts`, que git ignora.

## Estilo

Textos de la app y documentos en español; código, comentarios y commits en inglés. Conventional Commits, con una línea `AI: <modelo>` si ayudó una IA.
