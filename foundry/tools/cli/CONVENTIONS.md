# Conventions for operational tools

Rules for any command-line tool a Foundry module ships in `bin/` or that Foundry runs itself. `templates/tool.mjs` is a working example; copy it.

1. First positional is the target (a module id, a unit id, a directory). Everything else is a named flag. Flags are declared in a `spec` object and parsed by `parseArgs`: an unknown flag is an error (exit 2, FND-E002), `--help` is generated from the spec.
2. Data goes to stdout, logs and errors to stderr. A tool whose output is piped must still read correctly; `--json` prints exactly one JSON document on stdout.
3. Exit codes: `0` ok, `1` the check failed, `2` usage, `3` conflict that needs a human, `4` environment problem. Throw `FoundryError`; let `describe` print the two-line `FND-Exxx` plus `Fix:` form. Return the code from `main`, set `process.exitCode`, do not call `process.exit` in library code.
4. Run other programs with `run(cmd, argv)`: an argv array and no shell. Never build a command string from input.
5. Read JSON with `readJson` (a failure names the file, never its content) and write it with `writeJsonAtomic` (temp file in the same directory, fsync, rename).
6. `loadEnv(path)` reads `KEY=VALUE` lines and never overrides a variable that already exists. A tool has no default for a secret: a missing secret is an error that names the variable.
7. Log with `makeLog("<tool>")`: a `[tool]` prefix and a level, always on stderr.
8. One copy of each helper. Import from `tools/cli/src/index.mjs`; a pasted six-line loader is how three tools ended with three different loaders.
9. Declare every dependency. The CLI itself has none; a tool that needs a package lists it in its module manifest and `pins.json`, and runs on the pinned version.
10. Tests use `node:test`: one for the flag parser, one for the loader's no-override rule, one for atomic writes, one for argument handling with hostile text, and a smoke test of the tool (`--help` exits 0, a bad flag exits 2, valid input exits 0).
