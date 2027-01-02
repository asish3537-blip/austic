/** Store only explicitly dismissed payment reminder IDs, never orders, amounts or credentials.
 * New paid/tracking/partner alerts have different IDs and remain unaffected. */
const key="paustik:payment-reminders-dismissed:v1";
const limit=128;
type StorageAccess=Pick<Storage,"getItem"|"setItem">;
function read(storage:StorageAccess):string[]{
 try{const value:unknown=JSON.parse(storage.getItem(key)??"[]");return Array.isArray(value)?value.filter((id):id is string=>typeof id==="string"&&id.startsWith("payment:")).slice(-limit):[];}catch{return [];}
}
export function paymentReminderDismissed(storage:StorageAccess,id:string):boolean{
 return id.startsWith("payment:")&&read(storage).includes(id);
}
export function dismissPaymentReminder(storage:StorageAccess,id:string):void{
 if(!id.startsWith("payment:"))return;
 try{storage.setItem(key,JSON.stringify([...read(storage).filter(value=>value!==id),id].slice(-limit)));}catch{/* Storage unavailable: retain normal in-memory queue suppression. */}
}
