# Pins that need a human or a later unit

Generated alongside `pins.json` by the `foundry-schemas` builder from live registry lookups. `pins.json` holds one exact version per package; nothing here is a guess. Full evidence (rule per package, licence, registry latest) is in `docs/build/reports/foundry-schemas.pins-resolution.json`.

## Not pinned (no consistent exact version)

| Ecosystem | Package | Why it is not pinned |
|---|---|---|
| npm | `@auth/drizzle-adapter` | only usable with next-auth, which is not pinned (see next-auth) |
| npm | `@auth/prisma-adapter` | only usable with next-auth, which is not pinned (see next-auth) |
| npm | `next-auth` | its beta peer range requires @simplewebauthn/browser ^9 while the pinned @simplewebauthn pair is 14 (npm ERESOLVE); the spec keeps one auth library |
| npm | `publicsuffix-list` | not found in the npm registry |
| any | `cyclonedx` | EXTERNALS names an SBOM format, not one package; the npm and pip tools differ and the unit that uses it (ci-github-actions) has not chosen. Pin the chosen tool when it does. |

A builder that needs one of these writes `modules/<id>/PINS-REQUEST.json`; the integrator decides.

## Licence outside the C23 allowlist (MIT, Apache-2.0, BSD, ISC, OFL fonts)

These are pinned because EXTERNALS names them, but check C23 will report them until the owner records an exception or replaces them. Unlicense and public-domain style terms are permissive but not on the list.

| Ecosystem | Package | Version | Licence reported by the registry |
|---|---|---|---|
| npm | `@axe-core/playwright` | 4.14.1 | MPL-2.0 |
| npm | `@resvg/resvg-wasm` | 2.6.2 | MPL-2.0 |
| npm | `gsap` | 3.15.1 | Standard 'no charge' license: https://gsap.com/standard-license. |
| npm | `ical.js` | 2.2.1 | MPL-2.0 |
| npm | `postgres` | 4.3.0 | Unlicense |
| pip | `psycopg` | 3.3.10 | LGPL-3.0-only |
| pip | `python-telegram-bot` | 21.11.1 | GNU Lesser General Public License v3 (LGPLv3) |
| pip | `psycopg-binary` | 3.3.10 | LGPL-3.0-only |
| pub | `go_router` | 18.2.1 | none declared (verify before use) |

## Held back from the registry's latest tag

| Ecosystem | Package | Pinned | Latest tag | Reason |
|---|---|---|---|---|
| npm | `@types/node` | 22.20.8 | 26.6.12 | types for the Node 22 runtime the kit targets |
| npm | `firebase-admin` | 13.10.0 | 14.6.0 | the 14 line needs Node 24; the kit targets Node 22 |
| npm | `next` | 15.5.29 | 16.5.1 | FRAMEWORK-SPEC 8 names Next 15.5 |
| npm | `prisma` | 7.10.1 | 8.0.0-rc.43 | a source names Prisma 7; the registry latest is a release candidate |
| npm | `stripe` | 17.7.0 | 23.3.0 | a source names stripe 17 |
| npm | `typescript` | 5.9.3 | 7.0.2 | kept on the 5 line to match the Next 15.5 toolchain; 6 and 7 are bump candidates for an explicit unit |
| pip | `gspread` | 6.1.2 | 6.2.1 | exact version cited by a source |
| pip | `playwright` | 1.50.0 | 1.66.0 | exact version cited by a source |
| pip | `python-telegram-bot` | 21.11.1 | 22.8 | a source names python-telegram-bot 21 |

Every other pin is the registry's latest stable release. React 19, Tailwind 4 and zod 4 are the spec's stack majors and are also the latest lines. `pdf-lib` is pinned to 1.17.1, the version a source cites (it is also the registry's latest).

## Port notes: newer major than the surveyed sources used

Sources were written against these older majors; ported code may need API changes, or the integrator may hold a pin back with an explicit bump unit.

| Package | Pinned | Majors used by sources |
|---|---|---|
| `@anthropic-ai/sdk` | 1.21.0 | 0 |
| `@hookform/resolvers` | 7.0.18 | 3, 5 |
| `@sentry/nextjs` | 11.27.0 | 8, 10 |
| `@tanstack/react-table` | 9.3.1 | 8 |
| `@vitest/coverage-v8` | 5.1.2 | 4 |
| `bullmq` | 6.7.14 | 5 |
| `electron` | 45.7.0 | 44 |
| `framer-motion` | 15.0.2 | 12 |
| `helmet` | 9.0.0 | 7, 8 |
| `ioredis` | 6.2.0 | 5 |
| `jsdom` | 31.3.0 | 25, 26 |
| `motion` | 15.0.2 | 12, 13 |
| `nodemailer` | 10.6.7 | 6 |
| `pg-boss` | 12.42.0 | 10 |
| `postgres` | 4.3.0 | 3 |

## Dropped by the spec but pinned because EXTERNALS names them

FRAMEWORK-SPEC (decision O7 and the drop table) removes Prisma, Auth.js, BullMQ and the Express hardening kit. Their packages appear in the survey, so `prisma`, `@prisma/client`, `@prisma/adapter-pg`, `bullmq` and `express` are pinned so that no package named there is missing, not so that a module may depend on them. Auth.js (`next-auth` and its adapters) is listed under "Not pinned".

## Pinned although EXTERNALS does not name them

Peers and companions the named packages cannot run without: `react-dom`, `@types/react`, `@types/react-dom`, `@types/node`, `typescript-eslint`, `@eslint/js`, `@vitest/coverage-v8`, `jsdom`, `@testing-library/dom`, `@tailwindcss/postcss`, `react-is` (npm) and `uvicorn` (pip). Reasons are in the resolution report.

## Advisories

* `firebase-admin` 13 pulls a nested `@firebase/util` that declares Node 24 or newer; npm prints an engine advisory on Node 22. It is an optional peer for one provider mode only.
* Dart packages are the newest stable, non-discontinued releases on pub.dev. They are not resolved against a Flutter SDK (none is installed here); the flutter track must run `flutter pub get` once before the versions are trusted.
* `@anthropic-ai/sdk`, `@sentry/nextjs` and several others moved a major since the sources were written; see the port notes above.
