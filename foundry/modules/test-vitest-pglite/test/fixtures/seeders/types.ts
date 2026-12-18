// Fixture: the services a fixture seeder writes through (an in-memory store standing in for the app's services).
export interface FixtureRow {
  readonly table: string;
  readonly id: number;
  readonly value: number;
}
export interface FixtureDeps {
  readonly store: FixtureRow[];
}
