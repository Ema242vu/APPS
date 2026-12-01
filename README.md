This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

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

## Sistema de referidos

El panel está en `/referidos`. Usa Supabase (plan gratuito, sin tarjeta). Las
instrucciones completas están en [`supabase/README.md`](supabase/README.md).

## Códigos de alpha y puntos extra

La subpágina `/codigos` genera 1 código por visita (sin pasos de verificación)
y da **2 puntos** al ranking de quien lo genera.

**Configuración** (Cloudflare Pages → Settings → Variables, o `wrangler.toml`):

```
ALPHA_LINK=https://alpharede.com/545PJix1p3B   # link de alpha que redirige a /codigos
ALPHA_DOMAIN=alpharede.com                   # dominio para validar el Referer
```

Flujo:

1. El usuario pulsa **"🎁 Generar código (+2 puntos)"** (ranking o Cuenta).
2. `/api/codes/go` le guarda un pase de un solo uso en una cookie httpOnly y
   lo redirige (302) al link de alpha.
3. Alpha muestra los anuncios y devuelve al usuario a `/codigos`.
4. `/codigos` canjea el pase por **1 código** (`PERS-XXXXXXX`) + **2 puntos**.
5. El código se canjea en **Cuenta → Códigos** por 30 minutos de acceso
   directo extra.

Como el pase viaja en una cookie (y no en el `Referer`), el ciclo funciona
aunque alpha quite la cabecera de referencia. Cada pase es de un solo uso y
está vinculado a la IP (`alpha_passes`), así que no se pueden generar códigos
falsos ni repetir el mismo pase.

### Sin códigos gratis al recargar

Cuando el usuario llega a `/codigos` o `/ruleta` **directamente desde alpha**
(sin pasar por nuestro botón), el servidor usa el `Referer` como prueba de
que vio los anuncios. Como el `Referer` sigue siendo el link de alpha al
recargar la página o al navegar dentro del sitio, eso regalaba códigos.

Para evitarlo, al entregar un código se guarda una cookie httpOnly
(`persons_alpha_free_until`) que **bloquea la vía referer durante 15
minutos**. Pasado ese tiempo, o al pulsar nuestro botón (que crea un pase
nuevo de un solo uso), el usuario puede volver a conseguir un código.

## Descargas de las APKs
Las descargas son **directas**: no hay pasos de verificación. Al pulsar
"⬇ Descargar" el servidor (`/api/download/go`) redirige al link oficial de
alpha de cada app, que es donde están los anuncios y el archivo.

**Las descargas de apps NO suman puntos al ranking.** Los puntos del ranking
vienen **sólo del link de alpha que se da en la página `/ranking`** (el botón
"🎁 Generar código (+2 puntos)" y la ruleta): cada código = 2 puntos.

### Tiempo mínimo en alpha

Un pase creado con nuestro botón sólo vale si el usuario ha estado **al menos
10 segundos** en alpha (`ALPHA_MIN_DWELL_MS`). Si vuelve a los 2 segundos (sin
ver el anuncio) el pase se **quema** y no recibe ningún código: tiene que
pulsar el botón otra vez y esperar. Si tarda más de 10 minutos en volver, el
pase también caduca.

## Ruleta de premios

La subpágina `/ruleta` gira una ruleta con premios: **80 Robux**, **100
diamantes** y premios pequeños de 5 a 25 (los mínimos para poder canjear son
80 Robux o 100 Diamantes). El premio lo decide el servidor.

- **1 código de alpha = 1 giro** (el código se consigue tras ver los anuncios).
- Cada **250 giros** de la misma cuenta se entrega un **regalo garantizado**:
  el servidor sortea **una sola** de las dos opciones, **400 Robux** o
  **510 Diamantes** (nunca las dos).
- La ruleta tiene **80 sectores**: cada premio sale un **1,25%** y el **90%** de
  los giros son "Nada". Las probabilidades **no se muestran** en la web (sólo
  en este README):

  | Premio | Probabilidad | Premio | Probabilidad |
  | --- | --- | --- | --- |
  | 80 Robux | 1,25% | 20 Robux | 1,25% |
  | 100 Diamantes | 1,25% | 15 Robux | 1,25% |
  | 25 Diamantes | 1,25% | 10 Robux | 1,25% |
  | 10 Diamantes | 1,25% | 5 Diamantes | 1,25% |

  El resto (50%) es "Nada". Para cambiar hace falta llegar al mínimo
  (80 Robux o 100 Diamantes), así que los premios pequeños sirven para ir
  sumando.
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

**Configuración**:

```
ROULETTE_ALPHA_LINK=https://alpharede.com/KEBwaMt0Ys5   # link de alpha de la ruleta
```

Si no se define `ROULETTE_ALPHA_LINK`, se usa el valor por defecto.

La ruleta usa el mismo sistema de pases que `/codigos`: el botón "🎬 Ver
anuncios y conseguir un código" (`/api/roulette/go`) guarda un pase de un
solo uso en una cookie y redirige a alpha; al volver a `/ruleta` ese pase se
canjea por el código del giro (si el usuario ha estado al menos 10 segundos
en alpha).

## Ranking

El ranking (`/ranking`) muestra los puntos de cada usuario:

- **Sólo cuentan los puntos del link de alpha de esa página**: cada código
  generado suma **2 puntos** y cada giro de la ruleta también.
- **Las descargas de apps ya no suman nada** al ranking.
- Los puntos se guardan en la tabla `ranking_points` (D1); la API los lee de
  ahí, así que los recuentos antiguos de descargas quedan fuera del ranking.
- **Aparecen todas las personas** que han usado la web (la lista sale de
  `accounts`), aunque tengan 0 puntos: sólo el orden y los puntos mostrados
  usan `ranking_points`.


## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
