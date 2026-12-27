// Node SSR tests check markup. CSS layout is exercised separately in Chromium.
// Node ESM wraps Next's transpiled CommonJS image export. Use the real component,
// not a mocked <img>, so SSR still exercises Next Image and validates its props.
import { registerHooks } from "node:module";
const imageWrapper = new URL("./next-image-interop.mjs", import.meta.url).href;
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "next/image" && context.parentURL !== imageWrapper && context.parentURL?.endsWith(".tsx")) {
      return { url: imageWrapper, shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    return url.endsWith(".css") ? {shortCircuit:true,format:"module",source:"export default {}"} : next(url,context);
  }
});
