// Node SSR tests check markup. CSS layout is exercised separately in Chromium.
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,next){
  if (specifier === "next/image") return {shortCircuit:true,url:new URL("./next-image-node.mjs",import.meta.url).href};
  return next(specifier,context);
},load(url,context,next){
  return url.endsWith(".css") ? {shortCircuit:true,format:"module",source:"export default {}"} : next(url,context);
}});
