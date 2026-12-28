# Bot de Telegram para actualizar apps

El bot lee los mensajes o publicaciones de canal que le envías por Telegram, actualiza el catálogo y hace `git commit` + `git push` a GitHub automáticamente.

## 1. Crear el bot en Telegram

1. Abre Telegram y busca **@BotFather**.
2. Envía `/newbot`.
3. Elige un nombre y un usuario para el bot.
4. Copia el **token** que te da BotFather.

## 2. Configurar el token en Termux

Crea el archivo `.env.local` en la raíz del proyecto (no se sube a GitHub):

```bash
nano .env.local
```

Añade:

```env
TELEGRAM_BOT_TOKEN=123456789:ABCdef...
TELEGRAM_CHAT_ID=
GIT_BRANCH=main
TELEGRAM_AUTO_PUSH=true
```

De momento deja `TELEGRAM_CHAT_ID` vacío.

> Si el bot tenía un webhook activado (por ejemplo, de otra configuración), al arrancar se elimina automáticamente para poder usar `getUpdates` sin el error `Conflict: can't use getUpdates method while webhook is active`.

## 3. Arrancar el bot por primera vez

```bash
npm run bot
```

Abre Telegram, busca tu bot y envíale `/id` (o cualquier mensaje). El bot responderá con tu **Chat ID**. Cópialo y pégalo en `.env.local`:

```env
TELEGRAM_CHAT_ID=123456789
```

Detén el bot con `Ctrl+C` y vuelve a arrancarlo:

```bash
npm run bot
```

A partir de aquí solo atenderá los mensajes de ese chat. Opcionalmente puedes añadir `TELEGRAM_USER_ID=...` (el bot también lo muestra con `/id`) para limitarlo a tu usuario.

### Si publicas las apps en un canal

1. Agrega el bot como **administrador del canal** (con permiso para publicar mensajes).
2. Copia el ID del canal (empieza por `-100...`). Puedes obtenerlo reenviando una publicación del canal a un bot de ID o usando el propio bot en el canal.
3. Pon ese ID en `.env.local`:

```env
TELEGRAM_CHAT_ID=-1001234567890
```

El bot escucha las publicaciones nuevas (`channel_post`) y las ediciones (`edited_channel_post`) del canal. Si publicas la app en el canal, el bot la procesará y responderá en el mismo canal.

> Importante: si el bot está configurado con el ID de un canal, **no** procesará mensajes privados; debes publicar la app como publicación del canal.

## 4. Enviar una app

Puedes pegar el mismo formato que ya usas en tus publicaciones. Ejemplo de **app nueva**:

```text
Nombre: Mi App Premium
Versión: 1.2.3
Peso: 45 MB
Categoría: Video
Link: https://zflexlink.com/MiApp
Imagen: https://i.postimg.cc/.../icono.jpg
Descripción: Texto opcional para la ficha.
```

También reconoce mensajes con emojis y marcas, por ejemplo:

```text
*✅XyperHydra*
✨ | 100% Funcional

💎 MOD INFO:
●📁PESO: 22MB
●✅VERSIÓN: 4.99.20

💛Link 1:
https://zflexlink.com/XyperHydra

Imagen:
https://i.postimg.cc/.../xyper.jpg
```

- Si el nombre coincide con una app existente, **la actualiza** (link, versión, peso, imagen, etc.). Tolera diferencias de mayúsculas, espacios y estilos como `Ibis Paint X` ↔ `ibisPaint X Premium`.
- Si no existe, **la añade como nueva** y la coloca arriba en “Últimas actualizaciones”.
- Si incluyes `Categoría: X`, el bot asigna **exactamente** esa categoría, aunque sea personalizada. Si no la incluyes, la **detecta automáticamente** según el nombre y el texto (ignorando links y guías de descarga).
- Si una app ya existe y el mensaje trae una nueva `Imagen:` / `Icono:` / `Logo` (URL), el bot **reemplaza la imagen anterior** por la nueva. También reconoce URLs de imagen sin etiqueta si son de dominios habituales o terminan en `.jpg`, `.png`, `.webp`, etc.
- El bot valida el cambio con TypeScript antes de hacer el commit. Si algo falla, no publica nada y te avisa por Telegram.
- Después hace `git push` a `origin/main` (o a la rama que pongas en `GIT_BRANCH`).
- Cuando la app ya se subió correctamente, el aviso final del bot es **“❤️ Like para más apps”**.

### Categorías

Categorías reconocidas: `Video`, `Música`, `Social`, `Herramientas`, `Educación`, `Juegos`, `+18`, `ROMS`, `Add-ons Minecraft` y `Foto/Video`. Si pones otra categoría con `Categoría: X`, también se guarda exactamente como la escribas (máximo 40 caracteres).

Si no pones categoría, el bot intenta inferirla por el nombre y el texto; si no encuentra pistas, usa `Herramientas`. Las detecciones incluyen Música (FL Studio, piano, DAW, audio…), Video (películas, series, dramas, streaming…), Juegos, ROMS, Educación, Social, +18 y Add-ons Minecraft.

### Varios links

Si el mensaje trae varios links de descarga, el primero será el principal y los demás se guardan como “Opción 2”, “Opción 3”, etc.

Los links de líneas tipo `Cómo descargar con link 1:` se guardan como guía de descarga y **no** se mezclan con las opciones de descarga. Tampoco se guardan los links de canales de WhatsApp/Telegram usados como tutorial.

### Links escondidos en palabras

También funciona si una palabra tiene un hyperlink de Telegram (por ejemplo la palabra “Link 1” o “Descargar” con el enlace escondido detrás). El bot lee las entidades `text_link` del mensaje y las añade al texto para poder extraer la URL. Además acepta el texto como **caption** si reenvías una imagen con el mensaje de la app.

Si los links están en una **botonera** (botones inline con URL), el bot también los lee cuando el botón se llama `Link 1`, `Link 2`, `Descargar`, `Enlace`, `Opción`, etc.

Palabras que ayudan a priorizar el link principal: `Link`, `Enlace`, `Descarga`, `URL`, `Servidor`, etc. Para la imagen: `Imagen`, `Icono`, `Logo`, `Foto`.

También reconoce etiquetas numeradas con formato, negrita o cursiva:

```text
_Link 1:_
https://zflexlink.com/...

_Link 2:_
https://mediafire.com/...

_Imagen:_
https://i.postimg.cc/...
```

`Link 1` siempre se usa como descarga principal y `Link 2` como alternativa, aunque en el mensaje aparezca primero el `Link 2`.

## 5. Comandos del bot

- `/start` o `/help` — ayuda y plantilla.
- `/id` — muestra tu Chat ID y User ID.
- `/estado` — rama, apps del bot y si hay cambios sin commit.
- `/apps` — lista las apps agregadas o actualizadas por el bot.
- `/borrar slug` — quita una app gestionada por el bot (por ejemplo `/borrar mi-app`).
- `/push` — reintenta subir a GitHub cambios pendientes si falló un push.

## 6. Dejarlo corriendo en segundo plano (Termux)

```bash
termux-wake-lock
nohup npm run bot > bot.log 2>&1 &
```

Para ver lo que pasa:

```bash
tail -f bot.log
```

Para detenerlo:

```bash
pkill -f telegram-bot.mjs
```

> El bot corre en tu Termux: si apagas el teléfono o matas Termux, se detiene. Al volver a arrancarlo continúa desde el último mensaje procesado (guarda el offset en `.telegram-state.json`, que está en `.gitignore`).

> **Una sola instancia:** el bot crea `.telegram-bot.pid` al arrancar. Si intentas iniciar otra instancia, se cierra con un aviso para evitar el error `Conflict: terminated by other getUpdates request`. Para reiniciarlo, detén la instancia anterior con `pkill -f telegram-bot.mjs` y vuelve a arrancar.

## Seguridad

- El token va solo en `.env.local`, que está ignorado por Git. **Nunca lo subas al repositorio.**
- El bot ignora mensajes de chats distintos a `TELEGRAM_CHAT_ID`.
- En canales solo acepta publicaciones del canal configurado; el bot debe ser administrador del canal para recibir los `channel_post`.
- Si una publicación del canal no trae un link de descarga reconocible o no cumple el formato, el bot **se queda callado**: no publica errores ni avisos para evitar spam. Tampoco procesa sus propios mensajes, así que no puede entrar en bucle respondiéndose a sí mismo.
- El bot solo escribe en `data/telegram-apps.json`; no toca el resto del catálogo base.
- Si quieres que no haga push automático (solo commit local), pon `TELEGRAM_AUTO_PUSH=false`.
