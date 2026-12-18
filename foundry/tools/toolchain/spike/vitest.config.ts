import { mergeConfig } from "vitest/config";
import root from "../../../vitest.config";

// The spike is its own Vitest root (npx vitest run --root tools/toolchain/spike): it finds its tests under the
// same src/foundry/<id>/test layout an app copy has, and inherits every other setting from the root config.
export default mergeConfig(root, {
  test: { include: ["src/foundry/*/test/**/*.test.{ts,tsx}"] },
});
