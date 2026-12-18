// `node --experimental-strip-types --import ./ts-register.mjs file.ts` runs the module sources directly.
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);
