// Module hooks for the drain smoke: Node strips the TypeScript types itself; this resolves the extension-less relative
// specifiers the module sources use (`./logger`) to their `.ts` files.
export async function resolve(specifier, context, next) {
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.[cm]?[jt]s$/.test(specifier)) {
    try {
      return await next(`${specifier}.ts`, context);
    } catch {
      return next(specifier, context);
    }
  }
  return next(specifier, context);
}
