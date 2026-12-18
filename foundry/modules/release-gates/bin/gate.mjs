#!/usr/bin/env node
// `gate` command (see AGENT.md). All logic lives in src/cli.mjs so tests drive it in process.
import { gateMain } from "../src/cli.mjs";

const io = { cwd: process.cwd(), out: (line) => process.stdout.write(`${line}\n`), err: (line) => process.stderr.write(`${line}\n`) };
process.exitCode = await gateMain(process.argv.slice(2), io);
