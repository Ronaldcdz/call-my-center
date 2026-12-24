# Conectar "Entrar con Google"

El botón ya está hecho y sale desactivado. Se activa solo cuando Supabase tenga la llave: no hay que tocar código ni volver a publicar. Es gratis y toma unos 10 minutos.

## 1. Crear la llave en Google

1. Entra a https://console.cloud.google.com/projectcreate, escribe `Call my center` y toca **Crear**. No hace falta activar facturación.
2. Con ese proyecto elegido arriba, abre https://console.cloud.google.com/auth/overview y toca **Comenzar**.
   - Nombre de la app: `Call my center`. Correo de asistencia: el tuyo.
   - Público: **Externo**.
   - Contacto: tu correo. Acepta y crea.
3. En **Público** (https://console.cloud.google.com/auth/audience), toca **Publicar la app**. Si se queda en "Prueba", solo entran los correos que agregues a mano.
4. En **Clientes** (https://console.cloud.google.com/auth/clients), toca **Crear cliente**.
   - Tipo: **Aplicación web**. Nombre: `Call my center`.
   - Orígenes autorizados de JavaScript: `https://call-my-center.vercel.app`
   - URI de redireccionamiento autorizados: `https://wgnbajzrgdolauaclhun.supabase.co/auth/v1/callback`
   - Toca **Crear**.
5. Copia el **ID de cliente** y el **secreto del cliente**. El secreto se muestra una sola vez.

## 2. Ponerla en Supabase

1. Abre https://supabase.com/dashboard/project/wgnbajzrgdolauaclhun/auth/providers y elige **Google**.
2. Activa **Enable Sign in with Google**, pega el ID en **Client IDs** y el secreto en **Client Secret**, y toca **Save**.

No pegues el secreto en el chat ni en un archivo del proyecto.

## 3. Comprobar

1. Abre https://call-my-center.vercel.app/ajustes. En "Tu cuenta", **Entrar con Google** ya se puede tocar.
2. Entra. Debe decir "Entraste como" con tu correo y luego "Todo sincronizado."
3. Ábrela en otro equipo, entra con la misma cuenta y mira que estén los mismos días.

Google puede mostrar la dirección de Supabase en vez de "Call my center" al entrar. Cambiar eso pide verificar la app y un dominio propio; no afecta el uso.

## Si algo falla

| Qué sale | Qué hacer |
| --- | --- |
| `redirect_uri_mismatch` | El URI del paso 1.4 no es idéntico. Cópialo otra vez, sin espacios ni barra final |
| "Acceso bloqueado" o solo entras tú | La app sigue en "Prueba": paso 1.3 |
| El botón sigue desactivado | Falta guardar en Supabase, o recargar la página |
| Vuelve a otra dirección | En Supabase, **Authentication > URL Configuration** debe tener `https://call-my-center.vercel.app` |

## Para probar Google en tu computadora (opcional)

Agrega al cliente el URI `http://127.0.0.1:54321/auth/v1/callback` y configura el proveedor en `supabase/config.jsonc` con el ID y el secreto leídos de `.env`. Las pruebas automáticas no lo necesitan: crean usuarios en Supabase local.
