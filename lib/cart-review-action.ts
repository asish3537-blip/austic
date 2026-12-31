// A reservation is a snapshot. Only submission of a second request is blocked.
export function cartReviewAction(kitchen:boolean, choices:number, rows:readonly {status:string}[], quoted:boolean) {
 const visible=!kitchen && choices>0;
 const waiting=visible && rows.some(row=>row.status!=="DECLINED");
 const action=!visible ? null : !quoted ? "quote" : waiting ? null : "request";
 return {visible,waiting,action} as const;
}
