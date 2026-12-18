// The Vitest setup file vitestBase() registers: every test file runs with the network guard and temporary-folder
// cleanup installed, fails a test (or, after its last test, the file) that reached or tried to reach another
// machine even when the error was swallowed, and removes its temporary folders when the file passed; a file with a
// failing test keeps them for inspection.
import { afterAll, afterEach, beforeEach } from "vitest";
import { readTestEnv } from "./env";
import { assertNoBlockedAttempts, installNetworkGuard } from "./netguard";
import { cleanupTmp, installTmpCleanup } from "./tmp";

installNetworkGuard();
installTmpCleanup({ keep: readTestEnv().keepTmp });
let failed = false;

beforeEach((ctx) => {
  ctx.onTestFailed(() => {
    failed = true;
  });
});

afterEach(() => {
  assertNoBlockedAttempts();
});

afterAll(() => {
  try {
    assertNoBlockedAttempts(); // a refusal in an afterAll hook or after the file's last test
  } catch (e) {
    failed = true;
    throw e;
  } finally {
    if (!failed) cleanupTmp();
  }
});
