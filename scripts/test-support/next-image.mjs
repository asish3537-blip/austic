// Bridge the real Next CommonJS export to Node's ESM SSR test runner.
import { createRequire } from "node:module";
const m = createRequire(import.meta.url)("next/image");
export default m.default ?? m;
export const getImageProps = m.getImageProps;
