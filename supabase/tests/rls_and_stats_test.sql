-- End-to-end test of tenancy, permissions (RLS) and stats views.
-- Runs in a transaction that is ROLLED BACK: leaves no data behind.
-- Run: psql "$DATABASE_URL" -X -q -v ON_ERROR_STOP=1 -f supabase/tests/rls_and_stats_test.sql
-- Every check prints "PASS ..."; the first failure stops with "FAIL ...".
begin;
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','alice@test.dev','{"name":"Alice"}'),
 ('00000000-0000-0000-0000-00000000000b','bob@test.dev','{"name":"Bob"}'),
 ('00000000-0000-0000-0000-00000000000c','carol@test.dev','{"name":"Carol"}'),
 ('00000000-0000-0000-0000-00000000000d','alice2@test.dev','{"name":"alice"}');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claims', json_build_object('sub',uid,'role','authenticated')::text, true);
  perform set_config('role','authenticated', true); end $$;
create function pg_temp.su() returns void language plpgsql as $$ begin
  perform set_config('role','postgres', true); end $$;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as $$ begin
  if cond then raise notice 'PASS  %', label; else raise exception 'FAIL  %', label; end if; end $$;

do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000000a';
  b uuid := '00000000-0000-0000-0000-00000000000b';
  c uuid := '00000000-0000-0000-0000-00000000000c';
  d uuid := '00000000-0000-0000-0000-00000000000d';
  ga uuid; gb uuid; code_a text; s1 uuid; s2 uuid; t1 uuid; t2 uuid;
  p_alice uuid; p_bob uuid; p_guest uuid; p_carol uuid; n int; failed boolean;
  s3 uuid; t3 uuid; t4 uuid; p_ali uuid;
begin
  -- Check deferred FKs immediately so each violation surfaces at its own step.
  set constraints all immediate;
  perform pg_temp.ok((select count(*) from profiles where id in (a,b,c,d)) = 4, 'sign-up creates profiles');

  perform pg_temp.act_as(a); ga := create_group('Alpha Legends');
  perform pg_temp.act_as(c); gb := create_group('Other FC');
  perform pg_temp.su();
  select invite_code into code_a from groups where id = ga;
  perform pg_temp.ok(exists(select 1 from players where group_id=ga and user_id=a and role='owner'), 'creator becomes owner');

  perform pg_temp.act_as(b);
  perform pg_temp.ok(join_group(upper(code_a)) = ga, 'join by invite code (case-insensitive)');
  perform pg_temp.ok(join_group(code_a) = ga, 'joining twice is harmless');

  perform pg_temp.act_as(d); failed := false;
  begin perform join_group(code_a); exception when unique_violation then failed := true; end;
  perform pg_temp.ok(failed, 'duplicate name "alice" rejected (case-insensitive)');
  perform pg_temp.ok(join_group(code_a, 'Ali') = ga, 'join with a different display name works');

  failed := false;
  begin perform join_group('nope1234'); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'bad invite code rejected');

  -- Isolation: Carol (group B only) sees nothing of group A
  perform pg_temp.act_as(c);
  perform pg_temp.ok((select count(*) from groups) = 1, 'carol sees only her own group');
  perform pg_temp.ok(not exists(select 1 from players where group_id = ga), 'carol cannot see group A players');

  -- Admin (Alice) records a session in A
  perform pg_temp.act_as(a);
  select id into p_alice from players where group_id=ga and user_id=a;
  select id into p_bob   from players where group_id=ga and user_id=b;
  insert into players (group_id, display_name) values (ga, 'Guest Gary') returning id into p_guest;
  insert into sessions (group_id, session_date, kickoff_time) values (ga, '2026-12-03', '19:00') returning id into s1;
  insert into session_teams (group_id, session_id, name, goals_scored) values (ga, s1, 'Bibs', 3) returning id into t1;
  insert into session_teams (group_id, session_id, name, goals_scored) values (ga, s1, 'Non-bibs', 0) returning id into t2;
  insert into session_players (group_id, session_id, player_id, team_id, goals, assists) values
    (ga, s1, p_alice, t1, 2, 1), (ga, s1, p_bob, t1, 1, 1);
  insert into session_players (group_id, session_id, player_id, team_id, played_as_goalkeeper, saves) values
    (ga, s1, p_guest, t2, false, 0);
  update sessions set status='completed', player_of_session_id=p_alice where id=s1;
  insert into monthly_awards (group_id, month, player_id) values (ga, '2026-12-01', p_alice);
  perform pg_temp.ok(true, 'admin creates session, teams, stats, awards, guest');

  perform pg_temp.ok((select goals=2 and assists=1 and wins=1 and player_of_session_awards=1 and player_of_month_awards=1
                      from player_career_stats where player_id=p_alice), 'career stats for Alice correct');
  perform pg_temp.ok((select result from player_session_stats where player_id=p_guest) = 'L', 'guest gets a loss');

  -- Cross-group protection: Carol is admin of B, tries to use A's player in B's session
  perform pg_temp.act_as(c);
  select id into p_carol from players where group_id=gb and user_id=c;
  failed := false;
  begin
    insert into sessions (group_id, session_date) values (gb, '2026-12-04') returning id into s1;
    insert into session_players (group_id, session_id, player_id) values (gb, s1, p_alice);
  exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'cannot add another group''s player to a session');

  failed := false;
  begin insert into sessions (group_id, session_date) values (ga, '2026-12-04');
  exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'cannot write into a group you are not admin of');

  -- Member (Bob) permissions in A
  perform pg_temp.act_as(b);
  perform pg_temp.ok((select count(*) from player_career_stats) = 4, 'member reads group leaderboard');
  update players set display_name = 'Bobby' where id = p_bob;
  perform pg_temp.ok(true, 'member renames self');
  failed := false;
  begin update players set role='admin' where id = p_bob; exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'member cannot promote self');
  update players set display_name='Hacked' where id = p_alice;
  get diagnostics n = row_count;
  perform pg_temp.ok(n = 0, 'member cannot edit someone else');
  failed := false;
  begin update session_players set goals = 99 where player_id = p_bob; get diagnostics n = row_count; failed := (n = 0);
  exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'member cannot edit stats');

  -- save_session: one-shot editor save
  perform pg_temp.act_as(a);
  insert into sessions (group_id, session_date) values (ga, '2026-12-10') returning id into s2;
  perform save_session(s2, jsonb_build_object(
    'session', jsonb_build_object('session_date','2026-12-10','kickoff_time','19:30','venue','Pitch 2',
                                  'status','completed','player_of_session_id', p_bob),
    'teams', jsonb_build_array(jsonb_build_object('key','A','name','Reds','goals_scored',1),
                               jsonb_build_object('key','B','name','Blues','goals_scored',1)),
    'players', jsonb_build_array(
      jsonb_build_object('player_id', p_alice, 'team','A', 'goals',1),
      jsonb_build_object('player_id', p_bob,   'team','B', 'goals',1, 'assists',0),
      jsonb_build_object('player_id', p_guest, 'team','B', 'played_as_goalkeeper', true, 'saves',4))));
  perform pg_temp.ok((select count(*) from session_players where session_id=s2) = 3
                     and (select player_of_session_id from sessions where id=s2) = p_bob
                     and (select status from sessions where id=s2) = 'completed', 'save_session stores teams, players, POTS, status');
  perform pg_temp.ok((select result from player_session_stats where session_id=s2 and player_id=p_alice) = 'D', 'save_session draw computed');

  -- re-save: drop the guest, POTS becomes Alice
  perform save_session(s2, jsonb_build_object(
    'session', jsonb_build_object('status','completed','player_of_session_id', p_alice),
    'teams', jsonb_build_array(jsonb_build_object('key','A','name','Reds','goals_scored',2),
                               jsonb_build_object('key','B','name','Blues','goals_scored',1)),
    'players', jsonb_build_array(
      jsonb_build_object('player_id', p_alice, 'team','A', 'goals',2),
      jsonb_build_object('player_id', p_bob,   'team','B', 'goals',1))));
  perform pg_temp.ok((select count(*) from session_players where session_id=s2) = 2
                     and (select count(*) from session_teams where session_id=s2) = 2, 're-save removes dropped player and replaces teams');

  -- Points view (default weights): Alice 2 goals + win = 2*3 + 2 = 8; Bob 1 goal + loss = 3
  perform pg_temp.ok((select points from player_session_points where session_id=s2 and player_id=p_alice) = 8
                     and (select points from player_session_points where session_id=s2 and player_id=p_bob) = 3,
                     'session points use default weights');
  update groups set rating_weights = rating_weights || '{"goals": 5, "win": 0}' where id = ga;
  perform pg_temp.ok((select points from player_session_points where session_id=s2 and player_id=p_alice) = 10,
                     'session points follow the group''s custom weights');

  failed := false;
  begin perform save_session(s2, jsonb_build_object('session', jsonb_build_object('player_of_session_id', p_guest),
          'players', jsonb_build_array(jsonb_build_object('player_id', p_alice))));
  exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'player of the session must have played');

  failed := false;
  begin perform save_session(s2, jsonb_build_object('session', jsonb_build_object('status','completed'), 'players', '[]'::jsonb));
  exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'cannot complete a session with no players');

  perform pg_temp.act_as(b); failed := false;
  begin perform save_session(s2, '{}'::jsonb); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'member cannot save sessions');

  perform pg_temp.act_as(c); failed := false;
  begin perform save_session(s2, '{}'::jsonb); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'other group cannot save sessions');

  -- Live scoring: admins start/end; players in the session score it
  perform pg_temp.act_as(a);
  select id into p_ali from players where group_id=ga and user_id=d;
  insert into sessions (group_id, session_date) values (ga, '2026-12-10') returning id into s3;
  insert into session_teams (group_id, session_id, name) values (ga, s3, 'Red') returning id into t3;
  insert into session_teams (group_id, session_id, name) values (ga, s3, 'Blue') returning id into t4;
  insert into session_players (group_id, session_id, player_id, team_id) values
    (ga, s3, p_alice, t3), (ga, s3, p_bob, t4);

  perform pg_temp.act_as(b); failed := false;
  begin perform live_adjust_stat(s3, p_alice, 'goals', 1); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'no live scoring before the session starts');
  failed := false;
  begin perform start_session(s3); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'member cannot start a session');

  perform pg_temp.act_as(a);
  perform start_session(s3);
  perform pg_temp.ok((select status from sessions where id=s3) = 'live', 'admin starts a session (live)');
  failed := false;
  begin perform start_session(s3); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'a live session cannot be started again');

  perform pg_temp.act_as(b);
  perform pg_temp.ok(live_adjust_stat(s3, p_alice, 'goals', 1) = 1, 'player in session adds a goal for a teammate/opponent');
  perform pg_temp.ok((select goals_scored from session_teams where id=t3) = 1, 'goal moves the scorer''s team score');
  perform live_adjust_stat(s3, p_bob, 'own_goals', 1);
  perform pg_temp.ok((select goals_scored from session_teams where id=t3) = 2, 'own goal moves the other team''s score');
  perform live_adjust_stat(s3, p_alice, 'goals', -1);
  perform pg_temp.ok((select goals_scored from session_teams where id=t3) = 1, 'undoing a goal moves the score back');
  perform pg_temp.ok(live_adjust_stat(s3, p_alice, 'goals', -1) = 0
                     and (select goals_scored from session_teams where id=t3) = 1, 'stats never go below 0 (score untouched)');
  perform pg_temp.ok(live_adjust_score(s3, t4, 1) = 1, 'player in session adjusts a team score');
  perform pg_temp.ok(live_adjust_stat(s3, p_bob, 'saves', 1) = 1, 'player in session adds a save');

  failed := false;
  begin perform live_adjust_stat(s3, p_bob, 'team_id', 1); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'only real stat columns can be adjusted');
  failed := false;
  begin perform live_adjust_stat(s3, p_bob, 'goals', 5); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'changes are one tap at a time (+1/-1)');
  failed := false;
  begin perform live_adjust_stat(s3, p_guest, 'goals', 1); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'cannot score a player who is not in the session');

  update session_players set goals = 50 where session_id = s3;
  get diagnostics n = row_count;
  perform pg_temp.ok(n = 0, 'player cannot write stats directly (only one tap at a time)');
  update sessions set status = 'completed' where id = s3;
  get diagnostics n = row_count;
  perform pg_temp.ok(n = 0, 'player cannot end the session');

  perform pg_temp.act_as(d); failed := false;
  begin perform live_adjust_stat(s3, p_alice, 'goals', 1); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'group member not playing in the session cannot score it');
  perform pg_temp.act_as(c); failed := false;
  begin perform live_adjust_score(s3, t3, 1); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'other group cannot score it');

  perform pg_temp.act_as(a);
  perform pg_temp.ok(live_adjust_stat(s3, p_bob, 'blocks', 1) = 1, 'admin can score a live session');
  update sessions set status = 'completed' where id = s3;
  perform pg_temp.act_as(b); failed := false;
  begin perform live_adjust_stat(s3, p_alice, 'goals', 1); exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'no live scoring after the session ends');

  -- History protection
  perform pg_temp.act_as(a); failed := false;
  begin delete from players where id = p_bob; exception when others then failed := true; end;
  perform pg_temp.ok(failed, 'player with history cannot be deleted');

  -- An owner can delete a whole group, history and all
  perform pg_temp.act_as(a);
  set constraints all deferred;  -- as in a real request: checked at commit
  delete from groups where id = ga;
  set constraints all immediate;
  perform pg_temp.ok(not exists (select 1 from session_players where group_id = ga), 'group delete removes its history');
  get diagnostics n = row_count;
  perform pg_temp.ok(n = 1, 'owner deletes group with history');

  perform pg_temp.su();
end $$;
rollback;
select 'leftover test users: ' || count(*) from auth.users where email like '%@test.dev';
