import {UiText} from "./ui-language";
export function OrderChoice({plan=false,publish=false,menu=false,dashboard=false}:{plan?:boolean;publish?:boolean;menu?:boolean;dashboard?:boolean}){
 return <><svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
 {plan?<path d="M3 6h18v15H3zM3 10h18M8 3v5m8-5v5M8 15l3 3 5-5"/>:<path d="M2 3h3l3 12h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0"/>}
 </svg><UiText text={dashboard&&!plan?"Order your food":menu?(plan?"Meal subscription":"Order for today"):publish?(plan?"Create a meal plan":"Add a one-time meal"):(plan?"Meal plans":"Order food")}/></>;
}
