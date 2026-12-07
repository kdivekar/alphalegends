-- =============================================================================
-- A session can now be "live": started by an admin, being scored by its
-- players, not yet counted in stats. Flow: scheduled -> live -> completed.
-- (Separate migration: a new enum value can't be used in the transaction that
-- adds it.)
-- =============================================================================
alter type public.session_status add value if not exists 'live' after 'scheduled';
