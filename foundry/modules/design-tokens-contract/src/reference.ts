// foundry-plain: the neutral reference theme of contract v1, light and dark, authored once (dark is its own stepped
// palette, not an inversion). The JSON file is the source; css/tokens.css carries the same values and a test keeps
// them equal. Presets override it; nothing else in the kit names a colour.
import plain from "../themes/foundry-plain.theme.json";
import type { ThemeFile } from "./theme";

/** Freeze an imported JSON value all the way down, so no importer can repaint the reference for the whole process. */
function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

/** The reference theme file (validated against the theme schema by the tests). Frozen at every depth. */
export const FOUNDRY_PLAIN: ThemeFile = deepFreeze(plain as ThemeFile);
