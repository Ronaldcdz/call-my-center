# 0001. Cómo está hecha

23-12-2026. Aceptada.

## Decisión

Una sola página con Vue, Nuxt UI, Tailwind e IndexedDB (Dexie), servida como archivos por Vercel. No hay servidor propio: todo el cálculo pasa en el equipo de la persona.

## Por qué

- Tiene que abrir y anotar sin internet. Con los datos y el cálculo en el equipo, la red solo hace falta para sincronizar.
- Vue y Nuxt UI ya se usan en otro proyecto del dueño. React no aportaba nada aquí.
- IndexedDB guarda por registro y avisa entre pestañas; `localStorage` obligaría a reescribir todo en cada cambio.

## Consecuencias

- Los botones, el interruptor de ley y los iconos son propios, para calcar el diseño aprobado. De Nuxt UI se usan el interruptor base, las preguntas y los avisos. Sus iconos se descargan de internet y fallarían sin conexión.
- La versión nueva no se instala sola: aparece un aviso, y al aceptar se recupera lo que se estaba escribiendo.
- Safari puede borrar los datos de una página que no se abre en 7 días. Por eso el primer uso en iPhone empieza por agregarla al inicio.
