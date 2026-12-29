// Plain Node SSR tests do not use Next's bundler. Ignore stylesheet imports
// and normalize Next's CommonJS image default export, retaining the real component.
import {registerHooks,createRequire} from "node:module";
import {pathToFileURL} from "node:url";
const require=createRequire(import.meta.url);
const image=pathToFileURL(require.resolve("next/image")).href;
registerHooks({
 resolve(specifier,context,next){
  if(specifier==="next/image"&&!context.conditions.includes("require")){
   return {url:"data:text/javascript,"+encodeURIComponent(`import image from ${JSON.stringify(image)}; export default image.default ?? image; export const getImageProps=image.getImageProps;`),shortCircuit:true};
  }
  return next(specifier,context);
 },
 load(url,context,next){
  if(url.endsWith(".css"))return {format:"module",source:"export default new Proxy({}, {get:(_,key)=>String(key)})",shortCircuit:true};
  return next(url,context);
 }
});
