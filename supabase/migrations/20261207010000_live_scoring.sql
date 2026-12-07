-- =============================================================================
-- Live scoring.
--
-- Admins (owner/admin) start and end a session. While it is live, every
-- player in that session, plus admins, can adjust the score and the players'
-- stats one tap at a time. Each tap is an atomic +1/-1 in the database, so
-- several phones can score at once without overwriting each other.
--
-- Table write policies stay admin-only; these security definer functions are
-- the only way non-admins can change anything, and they check every call.
-- =============================================================================

-- Can the caller score this session right now? (live + admin or playing in it)
create or replace function public.can_score_session(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
      from public.sessions s
     where s.id = p_session_id
       and s.status = 'live'
       and (
         public.is_group_admin(s.group_id)
         or exists (
           select 1
             from public.session_players sp
             join public.players p on p.id = sp.player_id
            where sp.session_id = s.id
              and p.user_id = auth.uid()
         )
       )
  );
$$;

-- Admin: start a session (scheduled -> live). Needs at least one player.
create or replace function public.start_session(p_session_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_group_id uuid;
  v_status   public.session_status;
begin
  select group_id, status into v_group_id, v_status
    from public.sessions where id = p_session_id for update;
  if v_group_id is null or not public.is_group_member(v_group_id) then
    raise exception 'Session not found';
  end if;
  if not public.is_group_admin(v_group_id) then
    raise exception 'Only the group owner or admins can start a session';
  end if;
  if v_status <> 'scheduled' then
    raise exception 'Only a session that has not started can be started';
  end if;
  if not exists (select 1 from public.session_players where session_id = p_session_id) then
    raise exception 'Add the players before starting the session';
  end if;
  update public.sessions set status = 'live' where id = p_session_id;
end;
$$;

-- Live: change one player stat by +1/-1 (never below 0, never above 99).
-- A goal also moves the player's team score; an own goal moves the other
-- team's score (two-team games). Returns the player's new value.
create or replace function public.live_adjust_stat(
  p_session_id uuid, p_player_id uuid, p_stat text, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old     integer;
  v_new     integer;
  v_team_id uuid;
  v_target  uuid;
begin
  if p_delta not in (-1, 1) then
    raise exception 'Change must be +1 or -1';
  end if;
  if p_stat not in ('goals', 'assists', 'saves', 'blocks', 'own_goals') then
    raise exception 'Unknown stat %', p_stat;
  end if;
  if not public.can_score_session(p_session_id) then
    raise exception 'Only players in this live session can update it';
  end if;

  -- Lock the row, read the old value.
  execute format(
    'select %I, team_id from public.session_players
      where session_id = $1 and player_id = $2 for update', p_stat)
    into v_old, v_team_id
    using p_session_id, p_player_id;
  if v_old is null then
    raise exception 'That player is not in this session';
  end if;

  v_new := least(99, greatest(0, v_old + p_delta));
  if v_new = v_old then
    return v_new;
  end if;

  execute format(
    'update public.session_players set %I = $3
      where session_id = $1 and player_id = $2', p_stat)
    using p_session_id, p_player_id, v_new;

  -- Keep the score in step with goals / own goals.
  if v_team_id is not null and p_stat in ('goals', 'own_goals') then
    if p_stat = 'goals' then
      v_target := v_team_id;
    elsif (select count(*) from public.session_teams where session_id = p_session_id) = 2 then
      select id into v_target from public.session_teams
       where session_id = p_session_id and id <> v_team_id;
    end if;
    if v_target is not null then
      update public.session_teams
         set goals_scored = least(99, greatest(0, goals_scored + (v_new - v_old)))
       where id = v_target;
    end if;
  end if;

  return v_new;
end;
$$;

-- Live: change a team's score by +1/-1 (for goals not credited to a player).
create or replace function public.live_adjust_score(
  p_session_id uuid, p_team_id uuid, p_delta integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new integer;
begin
  if p_delta not in (-1, 1) then
    raise exception 'Change must be +1 or -1';
  end if;
  if not public.can_score_session(p_session_id) then
    raise exception 'Only players in this live session can update it';
  end if;
  update public.session_teams
     set goals_scored = least(99, greatest(0, goals_scored + p_delta))
   where id = p_team_id and session_id = p_session_id
  returning goals_scored into v_new;
  if v_new is null then
    raise exception 'Team not found in this session';
  end if;
  return v_new;
end;
$$;

revoke execute on function public.can_score_session(uuid)                        from public, anon;
revoke execute on function public.start_session(uuid)                            from public, anon;
revoke execute on function public.live_adjust_stat(uuid, uuid, text, integer)    from public, anon;
revoke execute on function public.live_adjust_score(uuid, uuid, integer)         from public, anon;
grant  execute on function public.can_score_session(uuid)                        to authenticated;
grant  execute on function public.start_session(uuid)                            to authenticated;
grant  execute on function public.live_adjust_stat(uuid, uuid, text, integer)    to authenticated;
grant  execute on function public.live_adjust_score(uuid, uuid, integer)         to authenticated;
