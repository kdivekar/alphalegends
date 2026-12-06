-- =============================================================================
-- Player-of-the-session suggestion: per-group points for each stat.
-- The app scores every player in a session with these weights and suggests
-- the top scorer; admins still choose the winner.
-- Keys: goals, assists, saves, blocks, own_goals, win, draw, clean_sheet.
-- =============================================================================
alter table public.groups
  add column if not exists rating_weights jsonb not null
  default '{"goals": 3, "assists": 2, "saves": 1, "blocks": 1, "own_goals": -1, "win": 2, "draw": 1, "clean_sheet": 2}'::jsonb
  check (jsonb_typeof(rating_weights) = 'object');
