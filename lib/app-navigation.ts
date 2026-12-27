export type AppRole="CUSTOMER"|"MOTHER"|"DELIVERY_AGENT"|"ADMIN";
export const appNavigation={
 CUSTOMER:[{label:"Home",icon:"home",href:"/customer/dashboard"},{label:"Orders",icon:"orders",href:"/customer/orders#order-history"},{label:"Paustik Pay",icon:"pay",href:"/customer/wallet"},{label:"Food shop",icon:"shop",href:"/customer/marketplace"},{label:"Website",icon:"globe",href:"/"}],
 MOTHER:[{label:"Kitchen",icon:"home",href:"/mother/dashboard"},{label:"Menu",icon:"menu",href:"/mother/dashboard#weekly-menu"},{label:"Orders",icon:"orders",href:"/mother/dashboard#incoming-orders"},{label:"Food shop",icon:"shop",href:"/mother/marketplace"},{label:"Website",icon:"globe",href:"/"}],
 DELIVERY_AGENT:[{label:"Jobs",icon:"jobs",href:"/delivery/dashboard#available-jobs"},{label:"Route",icon:"route",href:"/delivery/dashboard#delivery-route"},{label:"Tiffins",icon:"meal",href:"/delivery/dashboard#asap-deliveries"},{label:"Help",icon:"help",href:"/help#courier-onboarding"},{label:"Website",icon:"globe",href:"/"}],
 ADMIN:[{label:"Overview",icon:"menu",href:"/admin/paustik-admin"},{label:"Income",icon:"pay",href:"/admin/analytics"},{label:"Activity",icon:"orders",href:"/admin/orders"},{label:"People",icon:"people",href:"/admin/accounts"},{label:"Website",icon:"globe",href:"/"}]
} as const;
export const customerBottomNavigation = [
 {label:"Home",icon:"home",href:"/customer/dashboard"},
 {label:"Meals",icon:"meal",href:"/customer/dashboard?mode=once#customer-discover"},
 {label:"Plans",icon:"calendar",href:"/customer/dashboard?mode=subscription#customer-discover"},
 {label:"Paustik Pay",icon:"pay",href:"/customer/wallet"},
 {label:"ASAP Delivery",icon:"jobs",href:"/asap"},
] as const;

export function customerBottomNavigationIndex(path:string,mode:string|null){
 if(path==="/customer/dashboard")return mode==="once"?1:mode==="subscription"?2:0;
 if(path.startsWith("/customer/kitchens/"))return mode==="once"?1:mode==="subscription"?2:-1;
 if(path.startsWith("/customer/wallet"))return 3;
 return path==="/asap"||path.startsWith("/asap/")?4:-1;
}

export type AppIcon=typeof appNavigation[AppRole][number]["icon"]|"bell"|"meal"|"school"|"calendar";
export function activeNavigationIndex(role:AppRole,path:string,hash=""){
 const items=appNavigation[role];
 if((role==="MOTHER"||role==="CUSTOMER")&&(path==="/school-tiffins"||path==="/asap"))return -1;
 if(role==="DELIVERY_AGENT"&&path==="/delivery/dashboard"&&hash==="#school-deliveries")return 2;
 const exact=items.findIndex(item=>item.href===path+hash);if(exact>=0)return exact;
 if(role==="CUSTOMER"&&path.startsWith("/customer/purchases"))return 1;
 if(role==="CUSTOMER"&&path.startsWith("/customer/kitchens/"))return 0;
 return items.findIndex(item=>{const target=item.href.split("#")[0];return path===target||(target!=="/"&&path.startsWith(target+"/"));});
}
