// db-client owns no tables. Its one migration installs the dbc_set_updated_at() trigger function that
// updatedAtTrigger() points at; this file exists so the manifest's db block names a schema, and stays empty.
export const tables = {} as const;
