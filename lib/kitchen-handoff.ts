import {safeOrderReturn} from "./notification-target";
// Accept a kitchen identifier, never a caller-provided redirect URL.
export function kitchenId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  return /^(?:[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|sample-[a-z]{1,32})$/i.test(value) &&
    !/\s/.test(value) ? value : undefined;
}

export function signInLink(path: "/sign-in" | "/password-sign-in", value?: string) {
  const id = kitchenId(value);
  return id ? `${path}?kitchen=${encodeURIComponent(id)}` : path;
}

export function afterSignIn(destination: string, value?: string, scoofoo = false, asap = false) {
  if (typeof window!=="undefined" && destination==="/customer/dashboard" && !value && !scoofoo && !asap) {
    const partner=new URLSearchParams(window.location.search).get("earn");
    if(partner==="MOTHER" || partner==="DELIVERY_AGENT") return "/account/workspaces?apply="+partner;
  }
  if(!value&&!scoofoo&&!asap&&["/customer/dashboard","/mother/dashboard","/delivery/dashboard"].includes(destination)&&typeof window!=="undefined"){
    try{const raw=sessionStorage.getItem("paustik-order-return");sessionStorage.removeItem("paustik-order-return");if(raw){const intent=JSON.parse(raw),path=safeOrderReturn(intent.path);if(path&&typeof intent.expiresAt==="number"&&intent.expiresAt>Date.now()&&intent.expiresAt<=Date.now()+600000)return path;}}catch{/* Continue to the normal account destination. */}
  }
  if (asap && (destination === "/customer/dashboard" || destination === "/mother/dashboard")) return "/asap#asap-deliveries";
  if (scoofoo && ["/customer/dashboard", "/mother/dashboard", "/delivery/dashboard"].includes(destination)) return "/scoofoo/app";
  const id = kitchenId(value);
  return destination === "/customer/dashboard" && id ? `/customer/kitchens/${id}` : destination;
}
