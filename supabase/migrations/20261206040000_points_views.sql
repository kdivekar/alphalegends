-- =============================================================================
-- Points views: player-of-the-session points per player per completed session,
-- using each group's rating_weights (same formula as web/src/lib/rating.ts).
-- Monthly totals drive the player-of-the-month suggestion; career totals drive
-- the "Most points" leaderboard. security_invoker keeps RLS in force.
-- =============================================================================
create or replace view public.player_session_points
with (security_invoker = true) as
select
  ps.group_id,
  ps.session_id,
  ps.player_id,
  ps.display_name,
  ps.session_date,
  ps.month,
  (
      ps.goals     * coalesce((g.rating_weights ->> 'goals')::int, 3)
    + ps.assists   * coalesce((g.rating_weights ->> 'assists')::int, 2)
    + ps.saves     * coalesce((g.rating_weights ->> 'saves')::int, 1)
    + ps.blocks    * coalesce((g.rating_weights ->> 'blocks')::int, 1)
    + ps.own_goals * coalesce((g.rating_weights ->> 'own_goals')::int, -1)
    + case ps.result
        when 'W' then coalesce((g.rating_weights ->> 'win')::int, 2)
        when 'D' then coalesce((g.rating_weights ->> 'draw')::int, 1)
        else 0
      end
    + case when ps.clean_sheet then coalesce((g.rating_weights ->> 'clean_sheet')::int, 2) else 0 end
  )::int as points
from public.player_session_stats ps
join public.groups g on g.id = ps.group_id;

-- Per player per month: points plus the stats used to break ties / show context.
create or replace view public.player_monthly_points
with (security_invoker = true) as
select
  m.group_id,
  m.player_id,
  m.display_name,
  m.month,
  p.points,
  m.appearances,
  m.goals,
  m.assists,
  m.saves,
  m.blocks,
  m.wins,
  m.draws,
  m.losses,
  m.clean_sheets,
  m.player_of_session_awards
from public.player_monthly_stats m
join (
  select player_id, month, sum(points)::int as points
  from public.player_session_points
  group by player_id, month
) p on p.player_id = m.player_id and p.month = m.month;

-- All-time points per player.
create or replace view public.player_career_points
with (security_invoker = true) as
select group_id, player_id, display_name, sum(points)::int as points, count(*)::int as appearances
from public.player_session_points
group by group_id, player_id, display_name;
