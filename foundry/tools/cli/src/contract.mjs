// The one place the CLI imports the contract package (tools/schema), always from this checkout and always
// through its public entry. Everything else in tools/cli imports the contract from here.
export {
  validateDocument, formatFndError, formatErrors, resolveAlias, loadCapabilities, loadSynonyms, loadAliases,
  loadErrors, loadPins, printable, SCHEMA_DIR,
} from "../../schema/src/index.mjs";
