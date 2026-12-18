-- Fixture schema for the test-world contract: three tables in a foreign-key chain, identities, and an
-- append-only table whose DELETE trigger the reset must bypass (TRUNCATE does not fire row triggers).
CREATE TABLE org (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE
);
CREATE TABLE member (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id integer NOT NULL REFERENCES org (id),
  email text NOT NULL
);
--> statement-breakpoint
CREATE TABLE note (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  member_id integer NOT NULL REFERENCES member (id),
  body text NOT NULL
);
CREATE FUNCTION note_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'note is append-only';
END;
$$;
CREATE TRIGGER note_no_delete BEFORE DELETE OR UPDATE ON note FOR EACH ROW EXECUTE FUNCTION note_append_only();
