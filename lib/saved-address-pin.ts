import type { Address, Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { distanceMeters } from "@/lib/marketplace-rules";
import { isPracticeDeliveryAddress } from "@/lib/practice-delivery-address";

type Place = Pick<Address,"addressLine1"|"locality"|"city"|"pinCode"> & {addressLine2?:string|null};
type StoredPlace = Place & {userId:string;latitude:unknown;longitude:unknown};
const normalize=(value:string|null|undefined)=>(value??"").normalize("NFKC").toLocaleLowerCase("en-IN").replace(/[.,]/g," ").replace(/\s+/g," ").trim();
export function sameSavedPlace(a:Place,b:Place) {
  return !isPracticeDeliveryAddress(a)&&!isPracticeDeliveryAddress(b)&&
    (["addressLine1","addressLine2","locality","city","pinCode"] as const).every(field=>normalize(a[field])===normalize(b[field]));
}
function point(address:Pick<StoredPlace,"latitude"|"longitude">) {
  if(address.latitude==null||address.longitude==null)return null;
  const latitude=Number(address.latitude),longitude=Number(address.longitude);
  return Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180&&(latitude!==0||longitude!==0)?{latitude,longitude}:null;
}

/** Reuse only a previously saved location for the same full address and account.
 * Never infer a house location from a postcode, kitchen pin or another recipient.
 * Conflicting historical pins require a one-time confirmation instead. */
export function reusableSavedPin<T extends StoredPlace>(address:Place,userId:string,candidates:T[]):T|null {
  const matches=candidates.filter(row=>row.userId===userId&&sameSavedPlace(address,row)&&point(row));
  if(!matches.length)return null;
  if(matches.some(row=>distanceMeters(point(matches[0])!,point(row)!)>50))return null;
  return matches[0];
}

type AddressDb=Pick<Prisma.TransactionClient,"address">;
export async function findSavedPin(db:AddressDb,userId:string,address:Place) {
  if(isPracticeDeliveryAddress(address))return null;
  const rows=await db.address.findMany({where:{userId,pinCode:address.pinCode,latitude:{not:null},longitude:{not:null}},orderBy:{updatedAt:"desc"},take:100});
  return reusableSavedPin(address,userId,rows);
}

/** Use the requested address or the default; do not silently substitute a different
 * address. A read can resolve historic pins, and checkout persists the recovered
 * pin so courier routing and tracking use the same selected address. */
export async function customerDeliveryAddress(userId:string,addressId?:string,saveRecoveredPin=false,db:AddressDb=prisma):Promise<Address|null> {
  const address=await db.address.findFirst({where:{userId,id:addressId},orderBy:[{isDefault:"desc"},{createdAt:"asc"}]});
  if(!address)return null;
  if(isPracticeDeliveryAddress(address))return address;
  if(point(address))return address;
  const prior=await findSavedPin(db,userId,address);
  if(!prior)return address;
  const recovered={...address,latitude:prior.latitude,longitude:prior.longitude};
  if(!saveRecoveredPin)return recovered;
  // Do not overwrite an address or pin changed while the lookup was in flight.
  const result=await db.address.updateMany({where:{id:address.id,userId,updatedAt:address.updatedAt,OR:[{latitude:null},{longitude:null}]},data:{latitude:prior.latitude,longitude:prior.longitude}});
  if(result.count===1)return recovered;
  return db.address.findFirst({where:{id:address.id,userId}});
}
