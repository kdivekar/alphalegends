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

## Supabase Auth settings

In the Supabase dashboard → **Authentication → URL Configuration**:

- **Site URL**: `http://localhost:3000` for now (the production URL later).
- **Redirect URLs**: add `http://localhost:3000/**` (and later `https://<your-domain>/**`).

**Confirm email is currently OFF** (Authentication → Sign In / Providers → Email), so sign-up logs
the user straight in. Turn it back on before launch; the app handles both modes.

With confirmation on, sign-up sends an email whose link lands on `/auth/callback`. Supabase's built-in
email sender is rate-limited (a few emails per hour) and meant for testing; set up custom SMTP
(Authentication → Emails → SMTP settings) before inviting a whole group.

## Pages

| Route | What |
|---|---|
| `/signup`, `/login` | Email + password auth. `?next=` returns the user where they were going. |
| `/auth/callback` | Handles email confirmation links. |
| `/groups` | Your groups; create a group or join with an invite code. |
| `/join/[code]` | Invite link landing page. |
| `/g/[slug]` | Group home: players, and the invite link for admins. Non-members get "not found". |

`src/proxy.ts` sends logged-out visitors on `/groups`, `/g/*` and `/join/*` to `/login`; pages check
the user again on the server (`src/lib/auth.ts`).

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
