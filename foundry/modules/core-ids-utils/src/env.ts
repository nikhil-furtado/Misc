// The environment names this module owns, as data. Foundation code reads no environment: the app's env layer
// composes this spec, reads the value and passes it to `defineDriver(...).select(choice, settings)`.
export const envSpec = {
  AI_DRIVER: {
    required: false,
    secret: false,
    devDefault: "local",
    doc: "Name of the AI driver the app selects with defineDriver; read by the app's env layer, never by this module.",
  },
} as const;
