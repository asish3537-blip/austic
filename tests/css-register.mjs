import {registerHooks} from "node:module";
// CSS is evaluated in Chromium. Node's static markup tests need only class names.
registerHooks({load(url,context,next){
 if(url.endsWith(".css"))return {format:"module",shortCircuit:true,source:"export default new Proxy({}, {get:(_,name)=>String(name)})"};
 return next(url,context);
}});
