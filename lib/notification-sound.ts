export const muteCurrentAlertEvent="paustik-mute-current-order-alert";
export const enableCurrentAlertEvent="paustik-enable-current-order-alert";
export const newOfferAlertEvent="paustik-new-order-alert";

export type SoundNotice={id:string;title:string;kind?:string;createdAt:string;readAt:string|null};

// Only new order/delivery alerts re-arm a muted chime. Read, older and
// already-observed notifications never re-trigger it.
export function freshOrderSoundNotice(items:readonly SoundNotice[],since:number,seen:ReadonlySet<string>,now=Date.now()){
  return items.find(item=>!item.readAt&&!seen.has(item.id)&&
    (item.kind==="ORDER"||item.kind==="DELIVERY")&&
    Date.parse(item.createdAt)>since&&Date.parse(item.createdAt)<=now+10_000&&Date.parse(item.createdAt)>=now-120_000);
}
