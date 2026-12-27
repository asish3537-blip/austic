export const favouriteKinds=["KITCHEN","CUSTOMER","ORDER"] as const;
export type FavouriteKind=(typeof favouriteKinds)[number];
export function riderFavouriteTarget(kind:FavouriteKind,order:{id:string;kitchenId:string;customerId:string}){
 return kind==="KITCHEN"?order.kitchenId:kind==="CUSTOMER"?order.customerId:order.id;
}
export function riderFavouriteKey(kind:FavouriteKind,target:string){return kind+":"+target;}
