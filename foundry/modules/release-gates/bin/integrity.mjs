#!/usr/bin/env node
// `integrity` command (see AGENT.md). All logic lives in src/cli.mjs so tests drive it in process.
import { integrityMain } from "../src/cli.mjs";

const io = { cwd: process.cwd(), out: (line) => process.stdout.write(`${line}\n`), err: (line) => process.stderr.write(`${line}\n`) };
process.exitCode = await integrityMain(process.argv.slice(2), io);
