import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Absolute path of a file of this module. */
export const modulePath = (rel: string): string => fileURLToPath(new URL(`../../${rel}`, import.meta.url));

/** Text of a file of this module. */
export const moduleText = (rel: string): string => readFileSync(modulePath(rel), "utf8");

/** The Foundry theme schema, when this module still sits in the Foundry tree (an app copy has no tools/). */
export const schemaPath = fileURLToPath(new URL("../../../../tools/schema/theme.schema.json", import.meta.url));
export const hasSchema = existsSync(schemaPath);
