# Call my center

Anota tus horas del call center y mira cuánto vas a cobrar en la quincena: https://call-my-center.vercel.app

Funciona en el celular y en la computadora, también sin internet y sin cuenta.

## Para desarrollar

Hace falta [Bun](https://bun.sh) 1.5, Node 24 o más nuevo, y Docker para las pruebas.

```sh
bun install
bun run dev        # http://localhost:5173
bun run supabase   # Supabase local, para las cuentas y las pruebas
bun run check      # lint, tipos, pruebas y compilación
```

Para tener cuentas en desarrollo, copia `.env.example` a `.env` con los datos que da `bunx supabase status`. Sin ellos la app funciona igual, sin cuentas.

- Guía de uso: [docs/guia.md](docs/guia.md)
- Reglas de pago y alcance: [docs/plan.md](docs/plan.md)
- Conectar Google: [docs/google.md](docs/google.md)
- Qué se comprobó y qué falta: [docs/informe.md](docs/informe.md)
- Posibles mejoras: [docs/mejoras.md](docs/mejoras.md)
- Decisiones: [docs/decisions/](docs/decisions/)
