// foundry-plain: the neutral reference theme of contract v1, light and dark, authored once (dark is its own stepped
// palette, not an inversion). The JSON file is the source; css/tokens.css carries the same values and a test keeps
// them equal. Presets override it; nothing else in the kit names a colour.
import plain from "../themes/foundry-plain.theme.json";
import type { ThemeFile } from "./theme";

/** The reference theme file (validated against the theme schema by the tests). */
export const FOUNDRY_PLAIN: ThemeFile = Object.freeze(plain as ThemeFile);
