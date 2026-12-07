-- Teams of a session are inserted in one transaction, where now() is the same
-- for every row, so created_at couldn't order them. clock_timestamp() advances
-- within a transaction, keeping the first team first. (Queries also order by
-- id as a tie-breaker, for teams saved before this change.)
alter table public.session_teams alter column created_at set default clock_timestamp();
