# Alpha Legends

Track weekly football sessions: who played, goals, assists, saves, player of the session,
player of the month, and all-time leaderboards.

Multi-tenant: any group can sign up, create their own group, and invite their players.
Each group's data is fully separate.

## Status

Database schema only. See [docs/database.md](docs/database.md).

## Setting up the database

1. Create a Supabase project.
2. Open **SQL editor**, paste in
   [`supabase/migrations/20261205000000_initial_schema.sql`](supabase/migrations/20261205000000_initial_schema.sql)
   and run it.
3. Sign up in the app, create a group (you become its owner), and share the invite code.
