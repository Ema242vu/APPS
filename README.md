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

La subpágina `/codigos` genera 1 código por visita (sin los 4 pasos de
verificación) y da **2 puntos** al ranking de quien lo genera.

**Configuración** (Cloudflare Pages → Settings → Variables, o `wrangler.toml`):

```
ALPHA_LINK=https://alpharede.com/545PJix1p3B   # link de alpha que redirige a /codigos
ALPHA_DOMAIN=alpharede.com                   # dominio para validar el Referer
```

Flujo: el usuario entra por el link de alpha → ve los anuncios → llega a
`/codigos` → recibe su código (1 por visita) → canjea en **Cuenta → Códigos**
por 30 minutos sin pasos.

El paso de alpha se valida con un token de un solo uso vinculado a la IP
(`alpha_passes`), así que no se puede generar códigos falsos.


## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
