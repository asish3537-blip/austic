// All customer delivery paths must choose the same default (or newest fallback).
// The unique ID tie-break is deterministic even when two creation times match.
export const savedAddressOrder=[{isDefault:"desc" as const},{createdAt:"desc" as const},{id:"asc" as const}];
type AddressIdentity = {
  label: string; recipientName: string; phone: string; addressLine1: string;
  addressLine2?: string | null; locality: string; city: string; pinCode: string;
  latitude: number | {toString():string} | null; longitude: number | {toString():string} | null;
};
const normalize = (value:string | null | undefined) => (value ?? "").trim().replace(/\s+/g," ").toLowerCase();
const phone = (value:string) => value.replace(/[ ()-]/g,"");
const coordinate = (value:AddressIdentity["latitude"]) => value === null ? null : Number(value).toFixed(7);
export function addressTextKey(address:AddressIdentity){
  return JSON.stringify([normalize(address.label), normalize(address.recipientName), phone(address.phone),
    normalize(address.addressLine1), normalize(address.addressLine2), normalize(address.locality),
    normalize(address.city), address.pinCode.trim()]);
}
export function addressIdentityKey(address:AddressIdentity){
  return JSON.stringify([addressTextKey(address),coordinate(address.latitude),coordinate(address.longitude)]);
}
// Input is ordered default first, then newest. Keep distinct pins, recipients
// and labels; hide superseded unpinned non-default snapshots, never delete rows.
export function distinctSavedAddresses<T extends AddressIdentity & {isDefault:boolean}>(addresses:T[]):T[]{
  const pinned = new Set(addresses.filter(a=>a.latitude!==null&&a.longitude!==null).map(addressTextKey));
  const seen = new Set<string>();
  return addresses.filter(address=>{
    if(!address.isDefault && address.latitude===null && address.longitude===null && pinned.has(addressTextKey(address))) return false;
    const key=addressIdentityKey(address);
    if(seen.has(key))return false;
    seen.add(key); return true;
  });
}
