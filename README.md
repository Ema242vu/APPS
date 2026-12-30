This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Bot de Telegram

Puedes enviar actualizaciones o apps nuevas por Telegram y el bot actualiza el catálogo, valida TypeScript y hace `git push` a GitHub. Instrucciones completas en [`TELEGRAM_BOT.md`](TELEGRAM_BOT.md).

```bash
npm run bot
```

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Cuentas y seguridad

Las cuentas ya no se identifican sólo por el nombre. Para entrar hace falta
**nombre + contraseña**:

- La contraseña se guarda en D1 como **hash PBKDF2-SHA256 con sal**; nunca en
  claro.
- Al iniciar sesión se crea una sesión aleatoria de 30 días. El navegador sólo
  guarda un token en una cookie **httpOnly, SameSite=Lax y Secure**.
- Los puntos, la foto, los códigos y la ruleta usan el usuario de esa sesión.
  Aunque alguien envíe otro nombre a la API, no puede actuar como esa persona.
- Hay límite de intentos fallidos y el cambio de contraseña cierra las demás
  sesiones.
- Las cuentas antiguas (creadas sólo con el nombre) pueden **proteger su
  nombre** una vez creando una contraseña desde `/cuenta`. Después ya no se
  puede entrar sin ella.
- El botón **Cerrar sesión** borra la cookie del servidor y los datos privados
  locales. La foto pública elegida se muestra en un marco circular animado en
  `/cuenta`.

## Sistema de referidos

El panel está en `/referidos`. Usa Supabase (plan gratuito, sin tarjeta). Las
instrucciones completas están en [`supabase/README.md`](supabase/README.md).

## Códigos de alpha y puntos extra

La subpágina `/codigos` genera 1 código por visita (sin pasos de verificación).
El código **no suma puntos al generarse**: los puntos se suman sólo cuando el
usuario lo **canjea desde el ranking** (el botón "Canjear" lo hace él). Hay dos
métodos:

- **Normal**: 2 puntos por código.
- **Especial**: 3 puntos, con un **40% de probabilidad de 4**.

Al canjear hay un límite de **20 puntos por cuenta cada 3 horas** (ventana
móvil: cada canje deja de contar a las 3 horas). Si el premio del código no
cabe en el límite, el canje se rechaza y **el código no se gasta**, para que
pueda usarse más tarde. La comprobación se repite dentro del `UPDATE` del
canje para evitar que dos peticiones simultáneas superen el tope.

**La página `/codigos` es de entrega única**:

- Da **un solo código** por visita: no hay ningún botón para pedir otro desde
  ahí (para conseguir otro hay que volver al ranking y mirar los anuncios).
- El código **no se puede seleccionar ni copiar a mano**: la única forma de
  llevártelo es pulsar **"📋 Copiar código"**, que además te lleva al ranking
  con el código ya puesto en el campo (sólo falta pulsar "Canjear").
- El código se **oculta solo a los 15 segundos**.

Los **límites de códigos están desactivados**: se pueden generar todos los que
quieras (no hay tope por cuenta ni por IP). El único control es el **tiempo
real de anuncios** en alpha.

**Configuración** (Cloudflare → Settings → Variables, o `wrangler.toml` /
`wrangler.jsonc`):

```
# Varios links de alpha del MÉTODO NORMAL (2 puntos), separados por
# comas: en cada visita se usa uno al azar, así el tráfico se reparte
# entre las campañas.
ALPHA_LINKS=https://alpharede.com/VHZktDr7pP4,https://alpharede.com/oVGkM8LAFxz,https://alpharede.com/1y59ag2pPmw,https://alpharede.com/0iTRq1C6hTf,https://alpharede.com/gUBR52w9ksE,https://alpharede.com/XXiPSfL3C0v
# Links del MÉTODO ESPECIAL (3 puntos, 40% de probabilidad de 4).
# SOLO estos links permitidos; no se mezclan con otros.
ALPHA_LINKS_BONUS=https://alpharede.com/VHZktDr7pP4,https://alpharede.com/oVGkM8LAFxz,https://alpharede.com/1y59ag2pPmw,https://alpharede.com/0iTRq1C6hTf,https://alpharede.com/gUBR52w9ksE,https://alpharede.com/XXiPSfL3C0v
ALPHA_DOMAIN=alpharede.com                   # dominio para validar el Referer
```

Si sólo quieres un link normal, usa `ALPHA_LINK` (tiene prioridad sobre
`ALPHA_LINKS`). Todos los links de alpha llevan al mismo apartado
(`/codigos`): el destino es el mismo, sólo cambia el link de la campaña. La
ruleta usa únicamente los links normales (`ALPHA_LINKS`) y, si el pase es de
la ruleta, `/codigos` la redirige a `/ruleta`.

Flujo:

1. El usuario pulsa **"🎁 Generar código"** (ranking o Cuenta).
2. `/api/codes/go` le guarda un pase de un solo uso en una cookie httpOnly y
   lo redirige (302) a **uno de los links de alpha** (elegido al azar).
3. Alpha muestra los anuncios y devuelve al usuario a `/codigos`.
4. `/codigos` canjea el pase por **1 código** (`PERS-XXXXXXX`) — sin puntos.
5. El usuario pulsa **"📋 Copiar código"**: se le lleva al **ranking** con el
   código ya puesto (`/ranking?code=...`) y al pulsar **"Canjear"**
   (`POST /api/codes/claim`) se suman los puntos del código (2 normal, 3 o 4
   especial). Cada código se puede cobrar una sola vez.
6. El código también se canjea en **Cuenta → Códigos** por 30 minutos de acceso
   directo extra.

Como el pase viaja en una cookie (y no en el `Referer`), el ciclo funciona
aunque alpha quite la cabecera de referencia. Si alguien llega directamente
desde uno de los links permitidos de alpha, se acepta el `Referer` como
respaldo (con bloqueo de 15 minutos por navegador para evitar recargas). Cada pase es de un solo uso y
está vinculado a la IP (`alpha_passes`), así que no se pueden generar códigos
falsos ni repetir el mismo pase.

### Método especial (3 puntos, 40% de 4)

En el ranking y en Cuenta hay un segundo botón, **"⭐ Generar código especial"**
(`/api/codes/go?method=bonus`). Este método:

- Usa **sólo** links permitidos de `ALPHA_LINKS_BONUS` (que deben estar
también en `ALPHA_LINKS`); nunca otros enlaces.
- Da **3 puntos** al canjear el código, con un **40% de probabilidad de dar 4**.
- El premio se sortea en el servidor al generar el código y queda guardado en
  `user_codes.reward`; el cliente no puede elegir 3 o 4.
- Se canjea igual que el normal, en `/ranking` → "Canjear código". No se puede
  cobrar dos veces.
- Los links especiales deben tener `/codigos` como destino, igual que los
  normales.

El botón normal (`/api/codes/go`) sigue usando los 6 links de `ALPHA_LINKS` y
da 2 puntos.

### El código se oculta solo

En `/codigos` el código se muestra con una cuenta atrás de **15 segundos** y
después **desaparece solo** (estado "tu código ya no está visible"). El
código sigue siendo válido en el servidor: si el usuario lo copió, puede
canjearlo en el ranking o en Cuenta → Códigos.

### Sólo el botón oficial (sin códigos gratis)

La vía antigua que aceptaba el `Referer` de alpha como prueba de que el usuario
había visto los anuncios está **desactivada**: al recargar `/codigos` o
`/ruleta` (donde el `Referer` sigue siendo el link de alpha) el usuario ya no
consigue códigos gratis.

- El único camino válido es **pulsar nuestro botón** (`/api/codes/go` o
  `/api/roulette/go`), que crea el pase de un solo uso.
- Al entregar un código se guarda además una cookie httpOnly
  (`persons_alpha_free_until`) que bloquea esa vía durante **15 minutos**.

### Tiempo mínimo en alpha (el anuncio entero) y tiempo acumulado

Para recibir un código hay que tener **39 segundos de anuncios** acumulados
(`ALPHA_MIN_DWELL_MS`). El tiempo **se va sumando**:

- Cada vez que el usuario vuelve de alpha, el tiempo que ha estado allí
  se guarda (tabla `alpha_wait`, por IP y por tipo de código: `codigos` /
  `ruleta`).
- Si los anuncios de una campaña salen más rápido de la cuenta, el usuario
  **no se queda bloqueado**: vuelve a verlos y el tiempo se suma hasta
  completar el total.
- Una visita de menos de **10 s** (`ALPHA_MIN_STEP_MS`) no cuenta nada
  (el usuario se ha saltado los anuncios).
- Cuando el usuario recibe su código, el tiempo acumulado se reinicia.
- El tiempo acumulado se guarda 2 horas (`ALPHA_WAIT_TTL_MS`).

El mensaje que ve el usuario es exacto: *"Te falta ver los anuncios: te
faltan 12 s. Vuelve a verlos (el tiempo se va sumando)..."*.

Si el usuario tarda más de 10 minutos en volver, el pase caduca (tiene que
pulsar el botón otra vez).

Los valores se cambian en `lib/codes-server.ts` o con la variable de
entorno `ALPHA_MIN_DWELL_SEC` (segundos).

### El código te lleva solo al ranking

En `/codigos`, al pulsar **"📋 Copiar código"** el usuario se lleva
automáticamente al ranking con el código **ya puesto en el campo**
(`/ranking?code=PERS-XXXXXXX`): sólo tiene que pulsar **"Canjear"** para
sumar los puntos del código (2 normal, 3 o 4 especial). La URL se limpia sola
para no dejar el código en el historial del navegador.

## Descargas de las APKs
Las descargas son **directas**: no hay pasos de verificación. Al pulsar
"⬇ Descargar" el servidor (`/api/download/go`) redirige al link oficial de
alpha de cada app, que es donde están los anuncios y el archivo.

**Las descargas de apps NO suman puntos al ranking.** Los puntos del ranking
vienen **sólo del link de alpha que se da en la página `/ranking`** (el botón
"🎁 Generar código" y "⭐ Generar código especial"): el método normal da 2
puntos por código y el especial da 3 (40% de probabilidad de 4), y sólo cuando
el usuario escribe el código a mano. La ruleta va aparte y **no da puntos**.

## Ruleta de premios

La subpágina `/ruleta` gira una ruleta con premios: **80 Robux**, **100
diamantes** y premios pequeños de 5 a 25 (los mínimos para poder canjear son
80 Robux o 100 Diamantes). El premio lo decide el servidor.

- **1 código de la ruleta = 1 giro** (el código se consigue tras ver los
  anuncios).
- La ruleta usa **el mismo sistema de códigos**: tras ver los anuncios el
  código aparece en una caja grande («TU CÓDIGO DE GIRO») y el usuario sólo
  pulsa **"🎡 Girar la ruleta"**. No se puede escribir ni copiar a mano, y el
  tiempo de anuncios se comprueba igual que en `/codigos` (39 s acumulados,
  independientes de los del ranking).
- La ruleta usa **los mismos links rotativos de alpha** (`ALPHA_LINKS`) que el
  ranking. Como esos links vuelven a `/codigos`, si el pase que llega es de la
  ruleta, `/codigos` redirige al usuario a `/ruleta` **sin gastar el pase**,
  para que reciba allí su código de giro.
- **Los códigos son independientes**: el de `/codigos` da puntos al ranking y
  **no** sirve para girar; el de la ruleta da un giro y **no** da puntos de
  ranking (girar tampoco los suma). Cada tipo de código se guarda con su
  `purpose` en la tabla `user_codes` (`codigos` / `ruleta`).
- Cada **250 giros** de la misma cuenta se entrega un **regalo garantizado**:
  el servidor sortea **una sola** de las dos opciones, **400 Robux** o
  **510 Diamantes** (nunca las dos).
- La ruleta se **dibuja** con 80 sectores (8 premios y 72 "Nada"), pero el
  sorteo del servidor es **ponderado**: en total los premios salen un **2%** y
  el **98%** es "Nada". Cada premio tiene un **0,25%**. Las probabilidades **no
  se muestran** en la web (sólo en este README):

  | Premio | Probabilidad | Premio | Probabilidad |
  | --- | --- | --- | --- |
  | 80 Robux | 0,25% | 20 Robux | 0,25% |
  | 100 Diamantes | 0,25% | 15 Robux | 0,25% |
  | 25 Diamantes | 0,25% | 10 Robux | 0,25% |
  | 10 Diamantes | 0,25% | 5 Diamantes | 0,25% |

  El resto (**98%**) es "Nada". Para cambiar hace falta llegar al mínimo
  (80 Robux o 100 Diamantes), así que los premios pequeños sirven para ir
  sumando. Para ajustar la probabilidad total, cambia `ROULETTE_PRIZE_CHANCE`
  en `lib/roulette-constants.ts` (2 = 2%).
- Cada premio se entrega como código (`PREMIO-RBX80-XXXXXX`, `PREMIO-DIA100-...`,
  `PREMIO-GIFT-...`) que el usuario copia y el administrador entrega.

**Panel de administración**: `/admin/ruleta` (misma sesión que el panel de
referidos, `/admin/login`). Ahí puedes:

- **Verificar un código** de premio (si es real, de quién es, qué premio es y
  si ya se entregó).
- Ver el **listado completo** de premios con buscador por código o usuario.
- Marcar cada premio como **entregado** o devolverlo a pendiente.
- Ver estadísticas: giros totales, cuentas, robux/diamantes entregados,
  regalos, pendientes y entregados.

**Configuración**: la ruleta no tiene link propio: usa la misma lista
`ALPHA_LINKS` que el ranking (ver arriba).

La ruleta usa el mismo sistema de pases que `/codigos`: el botón "🎬 Ver
anuncios y conseguir un código" (`/api/roulette/go`) guarda un pase de un
solo uso en una cookie y redirige a alpha; al volver, si el pase es de la
ruleta, `/codigos` redirige a `/ruleta`, donde el pase se canjea por el
código del giro (si el usuario ha acumulado los 39 segundos de anuncios).
**La ruleta no da puntos de ranking**: ni crear el código ni girar suman
puntos. El tiempo acumulado de la ruleta es independiente del de los códigos
del ranking. En `/ruleta` **no se muestra el contador de segundos que falta**:
si aún no se completó el tiempo, el botón para volver a ver los anuncios sigue
disponible y el tiempo se va acumulando.

## Ranking

El ranking (`/ranking`) muestra los puntos de cada usuario:

- **Sólo cuentan los puntos de los links de alpha de esa página**: el método
  normal suma **2 puntos** por código y el especial suma **3 puntos** (40% de
  probabilidad de 4), pero **sólo cuando el usuario lo escribe a mano** en el
  campo "🏆 Canjear código" de `/ranking` (`POST /api/codes/claim`). Cada
  código se puede cobrar una sola vez. **La ruleta no suma puntos.**
- **Las descargas de apps ya no suman nada** al ranking.
- Los puntos se guardan en la tabla `ranking_points` (D1); la API los lee de
  ahí, así que los recuentos antiguos de descargas quedan fuera del ranking.
- **Historial público de puntos**: cada suma de puntos se registra en la tabla
  `ranking_point_events` con la **hora exacta** y su origen (hoy siempre
  `codigo`). Se muestra en `/ranking` («🕒 Historial de puntos») y cualquiera
  puede consultarlo sin sesión con `GET /api/ranking/events?limit=50`. El
  registro empieza con este cambio: los puntos anteriores no tienen hora de
  reclamo guardada.
- **Aparecen todas las personas** que han usado la web (la lista sale de
  `accounts`), aunque tengan 0 puntos: sólo el orden y los puntos mostrados
  usan `ranking_points`.

## Perfiles públicos

Al pulsar cualquier nombre del ranking (o del historial de puntos) se abre
`/perfil/<usuario>`, visible **sin sesión**. Muestra:

- Los **puntos del ranking** y cada canje registrado con su hora.
- Los **giros de la ruleta**: cuántos lleva y cada giro con su hora.
- Los **códigos obtenidos** con los anuncios: cuántos, para qué eran (ranking
  o giro), cada cuánto los consigue y la hora de cada uno.
- La **foto de perfil** del usuario, visible también en el ranking. Se recorta
  a un cuadrado de 320×320, se guarda en `accounts.profile_photo` y se publica
  al pulsar "Guardar perfil" (`POST /api/profile/photo`, sólo con sesión
  iniciada). Las fotos antiguas que sólo estaban en el navegador se
  sincronizan automáticamente al abrir la web. Son públicas, igual que el
  resto del perfil.

Las horas se muestran en la **hora local del visitante**. Nunca se muestran
los códigos en sí: son privados y de un solo uso.

API pública: `GET /api/ranking/profile?username=<usuario>`.


## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
