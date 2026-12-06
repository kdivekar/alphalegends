-- =============================================================================
-- Fix: deleting a group that has session history failed.
--
-- session_players and monthly_awards reference players with no ON DELETE
-- action, so a player with history can't be deleted. But when a whole group
-- is deleted, Postgres cascades to players before it has removed their
-- session_players / monthly_awards rows, and the check fired mid-cascade.
--
-- Making these two FKs DEFERRABLE INITIALLY DEFERRED moves the check to
-- commit time: a group delete succeeds (the history rows are gone by then),
-- while deleting a single player with history still fails.
-- =============================================================================
alter table public.session_players
  alter constraint session_players_group_id_player_id_fkey deferrable initially deferred;

alter table public.monthly_awards
  alter constraint monthly_awards_group_id_player_id_fkey deferrable initially deferred;
