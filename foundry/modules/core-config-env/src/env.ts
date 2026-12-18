// The variables this module owns, as data. Every app composes them with the other installed specs; nothing here reads
// the environment (foundation code takes the record as a parameter).
import { enumOf, postgresUrl, url } from "./fields";

export const envSpec = {
  APP_ENV: enumOf(["development", "test", "staging", "production"], {
    devDefault: "development",
    doc: "development, test, staging or production. Decides every production refusal; NODE_ENV never does. Unset means development unless the platform marks production.",
  }),
  APP_URL: url({
    required: "production",
    https: "production",
    devDefault: "http://localhost:3000",
    doc: "The public origin of the app, without a trailing slash, query or credentials; https in production and staging.",
  }),
  DATABASE_URL: postgresUrl({
    required: "production",
    doc: "postgres:// or postgresql:// connection URL. Required in production; when unset outside production the app may use an embedded database.",
  }),
  OPENBAO_ADDR: url({
    https: true,
    doc: "Optional HTTPS address of an OpenBao or Vault server for a SecretSource driver; no credentials, query or fragment.",
  }),
} as const;
