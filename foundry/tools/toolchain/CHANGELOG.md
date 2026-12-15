# Changelog

## 0.1.0

- [feat] Root toolchain: `package.json` with exact pins mirrored from `pins.json`, `tsconfig.base.json` (strict, `noUncheckedIndexedAccess`, Bundler resolution), `vitest.config.ts`, typed flat `eslint.config.mjs`, `pyproject.toml`, root `conftest.py`, `.gitignore`, `.nvmrc`, `.editorconfig`.
- [feat] `run-heavy`: a `flock` governor with three slots; Chrome and Postgres take two.
- [feat] `check-pins.mjs`: reports any version that differs from `pins.json`, in `package.json`, the lockfile or `npm ls`.
- [feat] Python harness: the `foundry_netguard` pytest plugin (four-layer network guard, forced test environment, fakes registry) and the `foundry_dualdb` fixture.
- [feat] `spike/` and `spike_py/`: proof that a copied module with extension-less sibling imports typechecks, tests and builds, and that the Python namespace package resolves.
- [feat] `TOOLCHAIN.md`: an honest inventory of what this environment can and cannot run.
