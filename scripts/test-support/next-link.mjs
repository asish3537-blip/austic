// Bridge the real Next CommonJS export to Node's ESM SSR test runner.
import { createRequire } from "node:module";
const m = createRequire(import.meta.url)("next/link");
export default m.default ?? m;
export const useLinkStatus = m.useLinkStatus;
