-- =============================================================================
-- Alpha Legends — initial schema (multi-tenant)
--
-- Tenancy model:
--   * A "group" is a tenant: one football group with its own players,
--     sessions, stats and awards. Nothing is shared between groups.
--   * A login (auth.users + profiles) can belong to many groups.
--   * Within a group, a person is a "player" row. Players can also be guests
--     (no login), so stats can be tracked for people who never sign up.
--   * Every tenant-owned table carries group_id, and composite foreign keys
--     make it impossible to mix rows from different groups.
--
-- Run this whole file once in the Supabase SQL editor (or `supabase db push`).
-- Requires Postgres 15+ (all current Supabase projects).
-- =============================================================================


-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
create type public.member_role     as enum ('owner', 'admin', 'member');
create type public.session_status  as enum ('scheduled', 'completed', 'cancelled');
create type public.player_position as enum ('GK', 'DEF', 'MID', 'FWD');


-- -----------------------------------------------------------------------------
-- Generic updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- -----------------------------------------------------------------------------
-- profiles: one per login, created automatically on sign-up.
-- Holds the name given at registration; used as the default display name
-- when the person creates or joins a group.
-- -----------------------------------------------------------------------------
create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null check (char_length(btrim(full_name)) between 2 and 50),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- The app passes the name at sign-up:
--   supabase.auth.signUp({ email, password, options: { data: { name } } })
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
             split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- -----------------------------------------------------------------------------
-- groups: the tenant.
-- -----------------------------------------------------------------------------
create table public.groups (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 2 and 60),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),  -- for URLs: /g/alpha-legends
  invite_code text not null unique default substr(md5(gen_random_uuid()::text), 1, 8),
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger groups_set_updated_at
  before update on public.groups
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- players: a person within one group (membership + stats identity).
-- user_id null = guest. An admin can link a guest to a login later.
-- -----------------------------------------------------------------------------
create table public.players (
  id                 uuid primary key default gen_random_uuid(),
  group_id           uuid not null references public.groups (id) on delete cascade,
  user_id            uuid references auth.users (id) on delete set null,
  display_name       text not null check (char_length(btrim(display_name)) between 2 and 30),
  role               public.member_role not null default 'member',
  avatar_url         text,
  preferred_position public.player_position,
  is_active          boolean not null default true,  -- false = hidden from pickers, history kept
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (group_id, id),       -- target for composite FKs
  unique (group_id, user_id)   -- a login is at most one player per group
);

-- Names unique within a group, ignoring case.
create unique index players_group_display_name_key
  on public.players (group_id, lower(display_name));
create index players_user_idx on public.players (user_id);

create trigger players_set_updated_at
  before update on public.players
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- Membership helpers used by RLS policies.
-- security definer so they can read players without recursing into RLS.
-- -----------------------------------------------------------------------------
create or replace function public.is_group_member(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.players
    where group_id = p_group_id and user_id = auth.uid()
  );
$$;

create or replace function public.is_group_admin(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.players
    where group_id = p_group_id and user_id = auth.uid()
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_group_owner(p_group_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.players
    where group_id = p_group_id and user_id = auth.uid() and role = 'owner'
  );
$$;


-- Players may edit their own name/avatar/position. Only group admins may change
-- role, is_active or user_id, and nobody may move a player to another group.
-- The SQL editor (role postgres) bypasses the admin check.
create or replace function public.protect_player_columns()
returns trigger
language plpgsql
as $$
begin
  if new.group_id is distinct from old.group_id then
    raise exception 'A player cannot be moved to another group';
  end if;

  if current_user = 'authenticated' and not public.is_group_admin(old.group_id) then
    if new.role      is distinct from old.role
    or new.is_active is distinct from old.is_active
    or new.user_id   is distinct from old.user_id then
      raise exception 'Only group admins can change role, is_active or user_id';
    end if;
  end if;
  return new;
end;
$$;

create trigger players_protect_columns
  before update on public.players
  for each row execute function public.protect_player_columns();


-- -----------------------------------------------------------------------------
-- RPCs: create a group, join a group by invite code.
-- These are the only ways for a regular user to become a player.
-- -----------------------------------------------------------------------------

-- Creates a group and makes the caller its owner. Returns the group id.
--   supabase.rpc('create_group', { p_name: 'Alpha Legends' })
create or replace function public.create_group(p_name text, p_display_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group_id uuid;
  v_name     text;
  v_slug     text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select coalesce(nullif(btrim(p_display_name), ''), pr.full_name)
    into v_name
    from public.profiles pr
   where pr.id = auth.uid();

  v_slug := btrim(regexp_replace(lower(p_name), '[^a-z0-9]+', '-', 'g'), '-');
  if v_slug = '' then
    v_slug := 'group';
  end if;
  if exists (select 1 from public.groups where slug = v_slug) then
    v_slug := v_slug || '-' || substr(md5(gen_random_uuid()::text), 1, 4);
  end if;

  insert into public.groups (name, slug, created_by)
  values (btrim(p_name), v_slug, auth.uid())
  returning id into v_group_id;

  insert into public.players (group_id, user_id, display_name, role)
  values (v_group_id, auth.uid(), v_name, 'owner');

  return v_group_id;
end;
$$;

-- Joins the group with this invite code as a member. Returns the group id.
-- If the caller is already in the group, just returns the id.
--   supabase.rpc('join_group', { p_invite_code: 'a1b2c3d4' })
create or replace function public.join_group(p_invite_code text, p_display_name text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group_id uuid;
  v_name     text;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;

  select id into v_group_id
    from public.groups
   where invite_code = lower(btrim(p_invite_code));

  if v_group_id is null then
    raise exception 'Invalid invite code';
  end if;

  if exists (select 1 from public.players
              where group_id = v_group_id and user_id = auth.uid()) then
    return v_group_id;
  end if;

  select coalesce(nullif(btrim(p_display_name), ''), pr.full_name)
    into v_name
    from public.profiles pr
   where pr.id = auth.uid();

  if exists (select 1 from public.players
              where group_id = v_group_id and lower(display_name) = lower(v_name)) then
    raise exception 'The name "%" is already taken in this group. Choose another display name.', v_name
      using errcode = 'unique_violation';
  end if;

  insert into public.players (group_id, user_id, display_name, role)
  values (v_group_id, auth.uid(), v_name, 'member');

  return v_group_id;
end;
$$;

-- Admin rotates the invite code (e.g. after it leaked). Returns the new code.
create or replace function public.regenerate_invite_code(p_group_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if not public.is_group_admin(p_group_id) then
    raise exception 'Only group admins can change the invite code';
  end if;
  update public.groups
     set invite_code = substr(md5(gen_random_uuid()::text), 1, 8)
   where id = p_group_id
  returning invite_code into v_code;
  return v_code;
end;
$$;

revoke execute on function public.create_group(text, text)          from public, anon;
revoke execute on function public.join_group(text, text)            from public, anon;
revoke execute on function public.regenerate_invite_code(uuid)      from public, anon;
grant  execute on function public.create_group(text, text)          to authenticated;
grant  execute on function public.join_group(text, text)            to authenticated;
grant  execute on function public.regenerate_invite_code(uuid)      to authenticated;


-- -----------------------------------------------------------------------------
-- sessions: one game. Stats only count once status = 'completed'.
-- -----------------------------------------------------------------------------
create table public.sessions (
  id                   uuid primary key default gen_random_uuid(),
  group_id             uuid not null references public.groups (id) on delete cascade,
  session_date         date not null,
  kickoff_time         time,
  duration_minutes     integer check (duration_minutes > 0),
  venue                text,
  status               public.session_status not null default 'scheduled',
  notes                text,
  player_of_session_id uuid,  -- FK added below, after session_players exists
  created_by           uuid references auth.users (id) on delete set null default auth.uid(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (group_id, id)
);

create index sessions_group_date_idx on public.sessions (group_id, session_date desc);
create index sessions_player_of_session_idx on public.sessions (player_of_session_id);

create trigger sessions_set_updated_at
  before update on public.sessions
  for each row execute function public.set_updated_at();


-- -----------------------------------------------------------------------------
-- session_teams: the sides in a session and their final score.
-- Optional, but wins/draws/losses and clean sheets need teams + scores.
-- -----------------------------------------------------------------------------
create table public.session_teams (
  id           uuid primary key default gen_random_uuid(),
  group_id     uuid not null,
  session_id   uuid not null,
  name         text not null,
  color        text,
  goals_scored integer not null default 0 check (goals_scored >= 0),
  created_at   timestamptz not null default now(),
  unique (session_id, name),
  unique (id, session_id),  -- target for the composite FK below
  foreign key (group_id, session_id)
    references public.sessions (group_id, id) on delete cascade
);

create index session_teams_session_idx on public.session_teams (session_id);


-- -----------------------------------------------------------------------------
-- session_players: attendance AND stats, one row per player per session.
-- This is the history table every dashboard is built from.
-- -----------------------------------------------------------------------------
create table public.session_players (
  group_id             uuid not null,
  session_id           uuid not null,
  player_id            uuid not null,
  team_id              uuid,
  played_as_goalkeeper boolean not null default false,

  goals      integer not null default 0 check (goals >= 0),
  assists    integer not null default 0 check (assists >= 0),
  saves      integer not null default 0 check (saves >= 0),      -- "goals saved" (keeper saves)
  blocks     integer not null default 0 check (blocks >= 0),     -- "goals defended": blocks, last-ditch tackles, line clearances
  own_goals  integer not null default 0 check (own_goals >= 0),
  notes      text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (session_id, player_id),
  -- session and player must belong to the same group
  foreign key (group_id, session_id)
    references public.sessions (group_id, id) on delete cascade,
  -- no ON DELETE action: a player with history can't be deleted
  -- (deactivate instead); deleting the whole group still cascades.
  foreign key (group_id, player_id)
    references public.players (group_id, id),
  -- the team must belong to the same session
  foreign key (team_id, session_id)
    references public.session_teams (id, session_id)
    on delete set null (team_id)
);

create index session_players_player_idx on public.session_players (player_id);
create index session_players_group_idx  on public.session_players (group_id);

create trigger session_players_set_updated_at
  before update on public.session_players
  for each row execute function public.set_updated_at();


-- Player of the session must be someone who played in that session.
alter table public.sessions
  add constraint sessions_player_of_session_fk
  foreign key (id, player_of_session_id)
  references public.session_players (session_id, player_id)
  on delete set null (player_of_session_id);


-- -----------------------------------------------------------------------------
-- monthly_awards: player of the month, one per group per month.
-- `month` is always the 1st of the month (e.g. 2026-12-01).
-- -----------------------------------------------------------------------------
create table public.monthly_awards (
  group_id   uuid not null references public.groups (id) on delete cascade,
  month      date not null check (extract(day from month) = 1),
  player_id  uuid not null,
  notes      text,
  created_at timestamptz not null default now(),
  primary key (group_id, month),
  foreign key (group_id, player_id) references public.players (group_id, id)
);

create index monthly_awards_player_idx on public.monthly_awards (player_id);


-- =============================================================================
-- Views for dashboards. Always filter by group_id in the app.
-- security_invoker = true makes them respect RLS, so a user can never see
-- another group's rows even if they forget the filter.
-- =============================================================================

-- One row per player per completed session, with derived result fields.
-- goals_conceded = goals scored by every other team in the session
-- (exact for the usual two-team game).
create view public.player_session_stats
with (security_invoker = true) as
select
  sp.group_id,
  sp.session_id,
  sp.player_id,
  p.display_name,
  s.session_date,
  date_trunc('month', s.session_date)::date as month,
  sp.team_id,
  t.name                                    as team_name,
  sp.played_as_goalkeeper,
  sp.goals,
  sp.assists,
  sp.saves,
  sp.blocks,
  sp.own_goals,
  t.goals_scored                            as team_goals,
  opp.goals_conceded,
  case
    when t.id is null or opp.max_opponent_goals is null then null
    when t.goals_scored > opp.max_opponent_goals then 'W'
    when t.goals_scored = opp.max_opponent_goals then 'D'
    else 'L'
  end                                       as result,
  coalesce(sp.played_as_goalkeeper and opp.goals_conceded = 0, false) as clean_sheet,
  coalesce(s.player_of_session_id = sp.player_id, false)              as is_player_of_session
from public.session_players sp
join public.sessions s
  on s.id = sp.session_id and s.status = 'completed'
join public.players p
  on p.id = sp.player_id
left join public.session_teams t
  on t.id = sp.team_id
left join lateral (
  select sum(o.goals_scored)::int as goals_conceded,
         max(o.goals_scored)      as max_opponent_goals
  from public.session_teams o
  where o.session_id = sp.session_id
    and o.id <> sp.team_id
) opp on true;


-- All-time totals per player: leaderboards and the player page.
--   select * from player_career_stats where group_id = $1 order by goals desc limit 10
create view public.player_career_stats
with (security_invoker = true) as
select
  p.group_id,
  p.id                                                    as player_id,
  p.display_name,
  p.avatar_url,
  p.is_active,
  count(ps.session_id)::int                               as appearances,
  coalesce(sum(ps.goals), 0)::int                         as goals,
  coalesce(sum(ps.assists), 0)::int                       as assists,
  coalesce(sum(ps.goals + ps.assists), 0)::int            as goal_contributions,
  coalesce(sum(ps.saves), 0)::int                         as saves,
  coalesce(sum(ps.blocks), 0)::int                        as blocks,
  coalesce(sum(ps.own_goals), 0)::int                     as own_goals,
  count(*) filter (where ps.result = 'W')::int            as wins,
  count(*) filter (where ps.result = 'D')::int            as draws,
  count(*) filter (where ps.result = 'L')::int            as losses,
  round(100.0 * count(*) filter (where ps.result = 'W')
        / nullif(count(*) filter (where ps.result is not null), 0), 1) as win_pct,
  count(*) filter (where ps.clean_sheet)::int             as clean_sheets,
  count(*) filter (where ps.is_player_of_session)::int    as player_of_session_awards,
  (select count(*) from public.monthly_awards ma
    where ma.player_id = p.id)::int                       as player_of_month_awards,
  round(coalesce(sum(ps.goals), 0)::numeric
        / nullif(count(ps.session_id), 0), 2)             as goals_per_game,
  min(ps.session_date)                                    as first_session,
  max(ps.session_date)                                    as last_session
from public.players p
left join public.player_session_stats ps on ps.player_id = p.id
group by p.id;


-- Totals per player per month: monthly leaderboards and the shortlist for
-- player of the month.
--   select * from player_monthly_stats where group_id = $1 and month = '2026-12-01'
create view public.player_monthly_stats
with (security_invoker = true) as
select
  ps.group_id,
  ps.player_id,
  ps.display_name,
  ps.month,
  count(*)::int                                        as appearances,
  sum(ps.goals)::int                                   as goals,
  sum(ps.assists)::int                                 as assists,
  sum(ps.goals + ps.assists)::int                      as goal_contributions,
  sum(ps.saves)::int                                   as saves,
  sum(ps.blocks)::int                                  as blocks,
  sum(ps.own_goals)::int                               as own_goals,
  count(*) filter (where ps.result = 'W')::int         as wins,
  count(*) filter (where ps.result = 'D')::int         as draws,
  count(*) filter (where ps.result = 'L')::int         as losses,
  count(*) filter (where ps.clean_sheet)::int          as clean_sheets,
  count(*) filter (where ps.is_player_of_session)::int as player_of_session_awards
from public.player_session_stats ps
group by ps.group_id, ps.player_id, ps.display_name, ps.month;


-- =============================================================================
-- Row Level Security
--   * You only ever see groups you belong to, and their data.
--   * Group admins/owners create sessions, enter stats, choose awards, add guests.
--   * Members edit only their own player row and profile.
--   * Groups are created/joined only through the RPCs above.
-- =============================================================================
alter table public.profiles        enable row level security;
alter table public.groups          enable row level security;
alter table public.players         enable row level security;
alter table public.sessions        enable row level security;
alter table public.session_teams   enable row level security;
alter table public.session_players enable row level security;
alter table public.monthly_awards  enable row level security;

-- profiles
create policy "read own profile"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "update own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- groups (insert only via create_group)
create policy "members read group"
  on public.groups for select to authenticated
  using (public.is_group_member(id));
create policy "admins update group"
  on public.groups for update to authenticated
  using (public.is_group_admin(id)) with check (public.is_group_admin(id));
create policy "owners delete group"
  on public.groups for delete to authenticated
  using (public.is_group_owner(id));

-- players
create policy "members read players"
  on public.players for select to authenticated
  using (public.is_group_member(group_id));
create policy "self or admin updates player"
  on public.players for update to authenticated
  using (user_id = (select auth.uid()) or public.is_group_admin(group_id))
  with check (user_id = (select auth.uid()) or public.is_group_admin(group_id));
create policy "admins add players"
  on public.players for insert to authenticated
  with check (public.is_group_admin(group_id));
create policy "admins delete players"
  on public.players for delete to authenticated
  using (public.is_group_admin(group_id));

-- sessions
create policy "members read sessions"
  on public.sessions for select to authenticated
  using (public.is_group_member(group_id));
create policy "admins write sessions"
  on public.sessions for all to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));

-- session_teams
create policy "members read session_teams"
  on public.session_teams for select to authenticated
  using (public.is_group_member(group_id));
create policy "admins write session_teams"
  on public.session_teams for all to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));

-- session_players
create policy "members read session_players"
  on public.session_players for select to authenticated
  using (public.is_group_member(group_id));
create policy "admins write session_players"
  on public.session_players for all to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));

-- monthly_awards
create policy "members read monthly_awards"
  on public.monthly_awards for select to authenticated
  using (public.is_group_member(group_id));
create policy "admins write monthly_awards"
  on public.monthly_awards for all to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));


-- =============================================================================
-- Getting started:
--   1. Sign up in the app.
--   2. Call create_group('Alpha Legends'): you become its owner.
--   3. Share the group's invite_code; others sign up and call join_group(code).
-- =============================================================================
