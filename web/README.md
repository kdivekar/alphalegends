# Kickabout — web app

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
  -t kickabout .
docker run -p 3000:3000 -e SITE_URL=http://localhost:3000 kickabout
```

The container listens on port 3000, runs as a non-root user, and has a health check on `/`.

### Published image

GitHub Actions ([`.github/workflows/docker.yml`](../.github/workflows/docker.yml)) builds the image
for `linux/amd64` on every push to `main` that touches `web/`, and publishes it to
GitHub Container Registry:

| Image | Meaning |
|---|---|
| `ghcr.io/kdivekar/kickabout:latest` | Newest build of `main` |
| `ghcr.io/kdivekar/kickabout:sha-<commit>` | One specific commit (pin this to roll back) |
| `ghcr.io/kdivekar/kickabout:<version>` | Pushed git tag `v<version>` |

Build-time values come from the repository variables `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Pull requests build the image as a check without publishing it.
To rebuild without a code change: Actions → Docker image → Run workflow.

Runtime settings for the host:

| Setting | Value |
|---|---|
| Port | `3000` |
| `SITE_URL` | The public address, e.g. `https://kickabout.example.com` (used in email links) |
| Health check | `GET /` returns 200 |

After the first deploy, add the public address to Supabase → Authentication → URL Configuration
(Site URL and Redirect URLs).
