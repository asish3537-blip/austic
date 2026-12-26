// Node SSR tests check markup. CSS layout is exercised separately in Chromium.
import {registerHooks} from "node:module";
registerHooks({load(url,context,next){
  return url.endsWith(".css") ? {shortCircuit:true,format:"module",source:"export default {}"} : next(url,context);
}});
