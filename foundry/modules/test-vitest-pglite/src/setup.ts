// The Vitest setup file vitestBase() registers: every test file runs with the network guard and temporary-folder
// cleanup installed, fails a test that reached (or tried to reach) another machine even when the error was
// swallowed, and removes its temporary folders when the file is done.
import { afterAll, afterEach } from "vitest";
import { readTestEnv } from "./env";
import { assertNoBlockedAttempts, installNetworkGuard } from "./netguard";
import { cleanupTmp, installTmpCleanup } from "./tmp";

installNetworkGuard();
installTmpCleanup({ keep: readTestEnv().keepTmp });

afterEach(() => {
  assertNoBlockedAttempts();
});

afterAll(() => {
  cleanupTmp();
});
