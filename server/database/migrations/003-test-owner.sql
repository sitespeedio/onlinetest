-- Adds owner: the signed-in user who added the test in the web GUI.
--
-- Apply with (see README.md in this directory for details):
--
--   docker compose exec -T postgresql \
--     sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
--     < server/database/migrations/003-test-owner.sql
--
-- Apply it before you deploy the new server. The new server writes owner,
-- and it does not start until the migration is applied. The previous
-- server continues to work on the migrated schema.
--
-- owner: the user name from the login (oauth2-proxy). With
-- search.onlyOwnTests, search shows users only their own tests and the
-- tests from the API. Nullable
-- with no default, so existing rows, tests from the API and tests without
-- the login stay NULL. Metadata-only change.
--
-- owner_index: search filters on owner. CREATE INDEX blocks writes while
-- it builds, which is short for a table of this size.

ALTER TABLE sitespeed_io_test_runs
    ADD COLUMN owner TEXT;

CREATE INDEX IF NOT EXISTS owner_index ON sitespeed_io_test_runs (owner);
