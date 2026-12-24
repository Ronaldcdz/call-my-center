# 0003. Cuentas y sincronización

23-12-2026. Aceptada.

## Decisión

La cuenta es opcional y se entra solo con Google, por Supabase. El equipo guarda siempre su copia completa; Supabase lleva los cambios de un equipo a otro.

- Cada día, break, lunch, nota, tarifa, fecha de cobro y los ajustes son una fila. Si dos equipos cambian cosas distintas del mismo día, quedan las dos.
- Si cambian la misma cosa, queda el último cambio (`updated_at`). El sello nunca retrocede, aunque el reloj del equipo esté atrasado.
- El servidor numera cada cambio aceptado (`seq`). Un equipo pide lo que hay después del último número que vio.
- Borrar deja la fila marcada, para que los otros equipos se enteren.
- Si un equipo borra un día y otro escribe en él, queda lo último: lo escrito después de borrar trae el día de vuelta.
- Al entrar por primera vez, los ajustes, tarifas y fechas de la cuenta mandan; los días y sus anotaciones se mezclan.
- Las reglas de la base (RLS) solo dejan que cada cuenta vea y cambie lo suyo. Los permisos los prueba `tests/sync`.

## Otras opciones

- **Guardar todo como un solo documento:** más simple, pero un equipo sin internet borraría lo que anotó el otro.
- **Una librería de sincronización (PowerSync, ElectricSQL):** otro servicio que mantener para muy pocos datos.

## Consecuencias

- Salir de la cuenta quita los datos de ese equipo; si falta algo por subir, avisa. Borrar la cuenta quita lo del servidor y deja lo del equipo.
- Un equipo con datos de una cuenta no acepta otra: primero se sale de la anterior.
- El botón de Google se activa solo cuando Supabase dice que Google está configurado.
- El plan gratis de Supabase pausa un proyecto tras una semana sin uso. No se evita a propósito: la app sigue funcionando en el equipo y sincroniza cuando se reactiva.
- La dirección y la llave pública de Supabase van dentro de la app, como está previsto. Lo que protege los datos es RLS.
