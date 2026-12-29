// Only preload for isolated Node SSR smoke tests; Next bundles CSS itself.
import { registerHooks } from "node:module";
const base = new URL("./", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith(".css")) {
      return { url:new URL("css.cjs",base).href, shortCircuit:true };
    }
    if (["next/link","next/image"].includes(specifier) && context.parentURL &&
        !context.parentURL.includes("/node_modules/") && !context.parentURL.startsWith(base.href)) {
      return { url:new URL(specifier.replace("/","-")+".mjs",base).href, shortCircuit:true };
    }
    return nextResolve(specifier,context);
  },
});
