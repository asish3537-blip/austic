import { createRequire } from "node:module";
const module = createRequire(import.meta.url)("next/image");
export default module.default ?? module;
