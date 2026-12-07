# Database design

Postgres on Supabase. The schema is in
[`supabase/migrations/20261205000000_initial_schema.sql`](../supabase/migrations/20261205000000_initial_schema.sql).

## Multi-tenancy: groups

The app is multi-tenant. Each **group** (e.g. "Alpha Legends") is a tenant with its own players,
sessions, stats and awards, and nothing is shared between groups.

- A **login** (`auth.users` + `profiles`) can belong to **many groups**.
- Inside a group, a person is a **player**. Each group has its own display name, role and stats for them.
- **Guests** are players without a login, so you can track people who never sign up.
- Every tenant table carries `group_id`. Composite foreign keys make cross-group mixing impossible
  (for example, you can't add a player from group A to a session in group B), and RLS hides other groups' rows.

### Flows

| Flow | How |
|---|---|
| Sign up | `supabase.auth.signUp({ email, password, options: { data: { name } } })`. This creates a `profiles` row. |
| Create a group | `supabase.rpc('create_group', { p_name })`. The caller becomes **owner**. |
| Invite people | Share `groups.invite_code` (as a link such as `/join/a1b2c3d4`). |
| Join a group | `supabase.rpc('join_group', { p_invite_code, p_display_name? })`. The caller becomes a **member**. Fails with a clear message if the name is taken in that group. |
| Leaked invite code | `supabase.rpc('regenerate_invite_code', { p_group_id })` (admins). |
| Remove someone, keep their stats | Admin sets `players.user_id = null`. They become a guest. |

## Tables

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : has
    AUTH_USERS ||--o{ PLAYERS : "is, per group"
    GROUPS ||--o{ PLAYERS : has
    GROUPS ||--o{ SESSIONS : has
    GROUPS ||--o{ MONTHLY_AWARDS : has
    PLAYERS ||--o{ SESSION_PLAYERS : "plays in"
    SESSIONS ||--o{ SESSION_PLAYERS : has
    SESSIONS ||--o{ SESSION_TEAMS : "split into"
    SESSION_TEAMS ||--o{ SESSION_PLAYERS : "member of"
    SESSION_PLAYERS |o--o| SESSIONS : "player of the session"
    PLAYERS ||--o{ MONTHLY_AWARDS : wins

    PROFILES {
        uuid id PK "= auth.users.id"
        text full_name "name given at sign-up"
    }
    GROUPS {
        uuid id PK
        text name
        text slug "unique, for URLs"
        text invite_code "unique"
    }
    PLAYERS {
        uuid id PK
        uuid group_id FK
        uuid user_id FK "null = guest"
        text display_name "unique per group"
        member_role role "owner | admin | member"
        bool is_active
    }
    SESSIONS {
        uuid id PK
        uuid group_id FK
        date session_date
        time kickoff_time
        session_status status "scheduled | live | completed | cancelled"
        uuid player_of_session_id FK
    }
    SESSION_TEAMS {
        uuid id PK
        uuid group_id FK
        uuid session_id FK
        text name
        int goals_scored
    }
    SESSION_PLAYERS {
        uuid session_id PK
        uuid player_id PK
        uuid group_id FK
        uuid team_id FK
        bool played_as_goalkeeper
        int goals
        int assists
        int saves
        int blocks
        int own_goals
    }
    MONTHLY_AWARDS {
        uuid group_id PK
        date month PK "1st of month"
        uuid player_id FK
    }
```

| Table | Purpose |
|---|---|
| `profiles` | One per login. The name given at sign-up, used as the default display name when joining a group. |
| `groups` | The tenant: name, URL slug, invite code. |
| `players` | A person within a group: display name, role, position, active flag. |
| `sessions` | One game: date, kick-off time, venue, status, player of the session. |
| `session_teams` | The sides in a session and the final score. Optional, but needed for wins/losses/clean sheets. |
| `session_players` | Attendance and that player's stats for that session. **This is the history.** Every dashboard adds up these rows. |
| `monthly_awards` | Player of the month, one per group per month. |

## Stats

Entered per player per session:

| Column | Meaning |
|---|---|
| `goals` | Goals scored |
| `assists` | Final pass before a goal |
| `saves` | Shots saved (usually by the keeper): "goals saved" |
| `blocks` | Blocks, last-ditch tackles and goal-line clearances: "goals defended" |
| `own_goals` | Just for fun |
| `played_as_goalkeeper` | Used for clean sheets |

Worked out automatically, never typed in: **appearances, wins/draws/losses, win %, clean sheets
(keeper and 0 conceded), goal contributions (G+A), goals per game, player-of-the-session count,
player-of-the-month count.**

## Rules enforced by the database

- Display names are unique within a group, ignoring case.
- Sessions, players, teams, stats and awards can't reference rows from another group.
- A player's team must belong to the same session.
- Player of the session must have played in that session.
- Only `completed` sessions count towards stats.
- Session flow: `scheduled` (draft) → `live` → `completed`. Only admins start (`start_session`) and end a session.
- Players with history can't be deleted; set `is_active = false` to hide them from pickers instead.
  (Checked at commit, so deleting a whole group with its history still works.)
- Only group admins can change a player's role, active flag or linked login.

## Views (read these from the app, always filtered by `group_id`)

| View | Use |
|---|---|
| `player_session_stats` | One row per player per completed session, with result / clean sheet / POTS flags. Player page match log. |
| `player_career_stats` | All-time totals per player. Every leaderboard: `... where group_id = $1 order by goals desc limit 10`. Player page header. |
| `player_monthly_stats` | Totals per player per month. Monthly leaderboards and the shortlist for player of the month. |

The yearly or season view comes from `player_session_stats` filtered by date.

## Permissions (RLS)

| Who | Can |
|---|---|
| Anyone signed in | Create a group; join one with an invite code; edit their own profile. |
| Group member | Read everything in their groups; edit their own player row (name, avatar, position). |
| Group admin / owner | Create sessions, pick attendees, enter stats and scores, choose awards, add guests, change roles, update the group, rotate the invite code. |
| Player in a **live** session | Adjust the score and any player's stats in that session, one +1/−1 at a time, through `live_adjust_stat` / `live_adjust_score`. A goal also moves the scorer's team score; an own goal moves the other team's. Nothing else (no teams, players, details or awards). |
| Group owner | Delete the group (cascades everything). |
| Anonymous | Nothing. |

Live scoring goes only through security definer functions that check `can_score_session` (session is
live, and the caller is an admin or plays in it) on every call; the table write policies stay admin-only.
Each tap is an atomic increment, so several phones can score at the same time without overwriting each other.

## Group logos (Storage)

- `groups.logo_url` holds the public URL of the current logo (null = initials badge).
- Supabase Storage bucket `group-logos`: public read, max 1 MB, PNG/JPEG/WebP only (no SVG).
  Files live at `<group_id>/logo-<timestamp>.webp`; only that group's admins can upload, replace or
  delete (`group_id_from_path()` + `is_group_admin()` policies on `storage.objects`).
- The app resizes images to 512 px WebP in the browser before upload, and deletes older files.
- Deleting a group does **not** delete its files in Storage; remove them via the Storage API first.

## Known gaps

- An admin can demote or unlink the owner. Fine among friends, but a product would need an
  "only owners can manage owners / always at least one owner" rule.
- An admin can link a guest to any login ID. A product would use a "claim this guest" request that the
  user accepts.

## Possible additions later

- **Player-of-the-session voting**: `session_votes (group_id, session_id, voter_id, player_id)`.
- **Per-session ratings** (1–10) from peers.
- **Goal events** (scorer, assister, minute) for "who assists whom" combos.
- **Seasons** table for named seasons.
- **Group settings** (which stats to show, team names/colours, timezone) as columns or a jsonb `settings` on `groups`.
- **Productisation**: `plan`/`subscription` columns on `groups`, usage limits, public read-only
  group pages via a `is_public` flag plus `anon` read policies.
