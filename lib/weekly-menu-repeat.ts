import {repeatMenuDates} from "./menu-repeat";
import {mealDeliveryInstant} from "./marketplace-rules";

export function weeklyRepeatDates(sourceStart:Date,sourceEnd:Date,target:string,now=new Date()){
 const dates=repeatMenuDates(target,7,now);
 if(dates[0].getUTCDay()!==1)throw new Error("Choose a Monday for the new menu week.");
 if(sourceStart.getUTCDay()!==1||sourceEnd.getTime()-sourceStart.getTime()!==6*86400000)throw new Error("Choose a complete Monday–Sunday menu week.");
 if(dates[0]<=sourceEnd)throw new Error("Choose a week after the source menu.");
 return dates;
}
export function mapWeeklySlot(sourceStart:Date,serviceDate:Date,dates:Date[],deliveryTime:string,now=new Date()){
 const offset=(serviceDate.getTime()-sourceStart.getTime())/86400000;
 if(!Number.isInteger(offset)||offset<0||offset>6||!dates[offset])throw new Error("The source menu contains an invalid date.");
 const date=dates[offset];
 if(mealDeliveryInstant(date,deliveryTime)<=now)throw new Error("A delivery time has already passed. Choose a later week.");
 return date;
}
