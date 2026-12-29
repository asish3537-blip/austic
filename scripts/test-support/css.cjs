// CSS itself is checked from source by stylesheet tests. SSR needs class names only.
module.exports = new Proxy({}, {get:(_,key)=>key==="__esModule"?false:String(key)});
