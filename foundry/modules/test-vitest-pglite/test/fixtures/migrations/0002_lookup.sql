-- Fixture: reference data a migration seeds, which a reset can keep.
CREATE TABLE plan_kind (
  code text PRIMARY KEY,
  label text NOT NULL
);
INSERT INTO plan_kind (code, label) VALUES ('basic', 'Basic'), ('plus', 'Plus');
ALTER TABLE org ADD COLUMN plan text REFERENCES plan_kind (code);
