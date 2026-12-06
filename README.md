# Kickabout

<img src="docs/brand/kickabout-mark.svg" width="64" alt="Kickabout logo: a K kicking a football">

Track weekly football sessions: who played, goals, assists, saves, player of the session,
player of the month, and all-time leaderboards.

Multi-tenant: any group can sign up, create their own group, and invite their players.
Each group's data is fully separate.

The repo is still called `alphalegends` after the first group that used it.
Brand: mark in `docs/brand/kickabout-mark.svg` (also `web/src/app/icon.svg`), green #10b981 → #047857.

## Repo layout

| Path | What |
|---|---|
| `web/` | Next.js app (TypeScript, Tailwind, Supabase auth). See [web/README.md](web/README.md). |
| `supabase/migrations/` | Database schema, applied in filename order. |
| `supabase/tests/` | SQL tests (run in a rolled-back transaction). |
| `docs/` | Design notes. Start with [docs/database.md](docs/database.md). |

## Database

1. Create a Supabase project.
2. `cp .env.example .env`, then set `DATABASE_URL` (Supabase → Connect → Session pooler).
   If the password has special characters, URL-encode them (`@` → `%40`).
3. Apply the schema and run the tests:
   ```bash
   set -a; source .env; set +a
   psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f supabase/migrations/20261205000000_initial_schema.sql
   psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_stats_test.sql
   ```
