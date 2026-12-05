# Alpha Legends — web app

Next.js 16 (App Router, Cache Components) + Tailwind + Supabase.

> This Next.js version differs from older ones (e.g. `middleware.ts` is now `src/proxy.ts`).
> Bundled docs are in `node_modules/next/dist/docs/`.

## Develop

```bash
cp .env.example .env.local   # fill in the Supabase URL and publishable key
npm install
npm run dev                  # http://localhost:3000
```

## Supabase clients

| File | Use in |
|---|---|
| `src/lib/supabase/client.ts` | Client Components (browser) |
| `src/lib/supabase/server.ts` | Server Components, Server Functions, Route Handlers. Reads cookies, so render inside `<Suspense>`. |
| `src/lib/supabase/proxy.ts` | Called by `src/proxy.ts` on every request to keep the login session fresh. |

## Docker

`next.config.ts` uses `output: "standalone"`. `NEXT_PUBLIC_*` values are baked in at build time,
so pass them as build args:

```bash
docker build \
  --build-arg NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxx \
  -t alphalegends-web .
docker run -p 3000:3000 alphalegends-web
```

The container listens on port 3000, runs as a non-root user, and has a health check on `/`.
