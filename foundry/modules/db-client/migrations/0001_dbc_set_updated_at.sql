-- db-client: the trigger function behind updatedAtTrigger(). A row's updated_at is set by the database on every
-- UPDATE, so a raw SQL update, a console session or another service cannot leave it stale. Append-only: change this
-- function in a new migration, never here.
CREATE OR REPLACE FUNCTION dbc_set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
