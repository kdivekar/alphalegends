-- =============================================================================
-- save_session: save everything on the session editor in one transaction.
--
-- Runs as the caller (security invoker), so RLS still applies; it also checks
-- admin rights up front to give a clear error.
--
-- p_payload:
-- {
--   "session": { "session_date": "2026-12-06", "kickoff_time": "19:00",
--                "venue": "...", "notes": "...", "status": "completed",
--                "player_of_session_id": "<player uuid or null>" },
--   "teams":   [ { "key": "A", "name": "Bibs", "color": null, "goals_scored": 5 },
--                { "key": "B", "name": "Non-bibs", "goals_scored": 3 } ],
--   "players": [ { "player_id": "<uuid>", "team": "A", "played_as_goalkeeper": false,
--                  "goals": 2, "assists": 1, "saves": 0, "blocks": 0, "own_goals": 0 } ]
-- }
-- Teams are replaced on every save. Players missing from "players" are
-- removed from the session (with their stats for it).
-- =============================================================================
create or replace function public.save_session(p_session_id uuid, p_payload jsonb)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_group_id  uuid;
  v_session   jsonb := coalesce(p_payload -> 'session', '{}'::jsonb);
  v_players   jsonb := coalesce(p_payload -> 'players', '[]'::jsonb);
  v_team      jsonb;
  v_team_ids  jsonb := '{}'::jsonb;
  v_team_id   uuid;
  v_status    public.session_status;
  v_pots      uuid;
begin
  select group_id into v_group_id
    from public.sessions where id = p_session_id
    for update;
  if v_group_id is null then
    raise exception 'Session not found';
  end if;
  if not public.is_group_admin(v_group_id) then
    raise exception 'Only group admins can edit sessions';
  end if;

  if exists (select 1 from jsonb_array_elements(v_players) x
              where nullif(x ->> 'player_id', '') is null) then
    raise exception 'Every player row needs a player_id';
  end if;

  v_status := coalesce(nullif(v_session ->> 'status', ''), 'scheduled')::public.session_status;
  v_pots   := nullif(v_session ->> 'player_of_session_id', '')::uuid;

  if v_status = 'completed' and jsonb_array_length(v_players) = 0 then
    raise exception 'Add the players who played before completing the session';
  end if;

  -- Details. Clear player of the session first: it references session_players,
  -- which may be about to change.
  update public.sessions set
    session_date         = coalesce(nullif(v_session ->> 'session_date', '')::date, session_date),
    kickoff_time         = nullif(v_session ->> 'kickoff_time', '')::time,
    venue                = nullif(btrim(v_session ->> 'venue'), ''),
    notes                = nullif(btrim(v_session ->> 'notes'), ''),
    player_of_session_id = null
  where id = p_session_id;

  -- Teams: replace. Deleting sets session_players.team_id to null via FK.
  delete from public.session_teams where session_id = p_session_id;
  for v_team in select * from jsonb_array_elements(coalesce(p_payload -> 'teams', '[]'::jsonb)) loop
    insert into public.session_teams (group_id, session_id, name, color, goals_scored)
    values (v_group_id, p_session_id,
            btrim(v_team ->> 'name'),
            nullif(v_team ->> 'color', ''),
            coalesce((v_team ->> 'goals_scored')::int, 0))
    returning id into v_team_id;
    v_team_ids := v_team_ids || jsonb_build_object(v_team ->> 'key', v_team_id);
  end loop;

  -- Attendance: remove players no longer listed, then upsert the rest.
  delete from public.session_players sp
   where sp.session_id = p_session_id
     and not exists (select 1 from jsonb_array_elements(v_players) x
                      where (x ->> 'player_id')::uuid = sp.player_id);

  insert into public.session_players
    (group_id, session_id, player_id, team_id, played_as_goalkeeper,
     goals, assists, saves, blocks, own_goals)
  select v_group_id, p_session_id,
         (x ->> 'player_id')::uuid,
         (v_team_ids ->> (x ->> 'team'))::uuid,
         coalesce((x ->> 'played_as_goalkeeper')::boolean, false),
         coalesce((x ->> 'goals')::int, 0),
         coalesce((x ->> 'assists')::int, 0),
         coalesce((x ->> 'saves')::int, 0),
         coalesce((x ->> 'blocks')::int, 0),
         coalesce((x ->> 'own_goals')::int, 0)
    from jsonb_array_elements(v_players) x
  on conflict (session_id, player_id) do update set
    team_id              = excluded.team_id,
    played_as_goalkeeper = excluded.played_as_goalkeeper,
    goals                = excluded.goals,
    assists              = excluded.assists,
    saves                = excluded.saves,
    blocks               = excluded.blocks,
    own_goals            = excluded.own_goals;

  -- Player of the session (FK guarantees they played) and status.
  update public.sessions
     set player_of_session_id = v_pots,
         status               = v_status
   where id = p_session_id;
end;
$$;

revoke execute on function public.save_session(uuid, jsonb) from public, anon;
grant  execute on function public.save_session(uuid, jsonb) to authenticated;
