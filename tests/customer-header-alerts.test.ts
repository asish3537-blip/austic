import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {freshOrderSoundNotice} from "../lib/notification-sound";
const src=(file:string)=>readFileSync(file,"utf8");

test("compact header preserves logical tab order and full language picker, without duplicate home search",()=>{
 const header=src("components/workspace-controls.tsx");
 const account=src("components/account-navigation.tsx");
 assert.ok(header.indexOf('<HeaderBrand')<header.indexOf('quick-search-trigger'));
 assert.ok(header.indexOf('quick-search-trigger')<header.indexOf('data-language-code'));
 assert.ok(header.indexOf('{beforeMenu}')<header.indexOf('workspace-menu-trigger'));
 assert.ok(header.indexOf('workspace-menu-trigger')<header.indexOf('{afterMenu}'));
 assert.match(account,/beforeMenu=\{role==="ADMIN"\?<AppNotificationLink/);
 assert.match(account,/utility-help[\s\S]*?role!=="ADMIN"&&<AppNotificationLink placement="dock"\/>/);
 assert.match(header,/role === "CUSTOMER" && pathname!=="\/customer\/dashboard"/);
 assert.doesNotMatch(account,/CustomerCartButton/);
 assert.match(src("components/customer-orders-shortcut.tsx"),/<WorkspaceOrdersShortcut role="CUSTOMER"\/><CustomerCartButton\/>/);
 assert.match(account,/afterMenu=\{<AccountMenu/);
 assert.match(src("components/header-language.module.css"),/width:44px;min-width:44px/);
 assert.match(src("components/ui-language.tsx"),/<option value="or">/);
});
test("only fresh unread order or delivery notices cause a new chime",()=>{
 const now=Date.parse("2026-12-22T09:00:00Z");
 const item=(id:string,kind:string,offset:number,readAt:string|null=null)=>({id,title:id,kind,createdAt:new Date(now+offset).toISOString(),readAt});
 const items=[item("old","ORDER",-90_000),item("paid","PAYMENT",-2000),item("seen","DELIVERY",-4000),item("read","ORDER",-3000,"done"),item("new","ORDER",-1000)];
 assert.equal(freshOrderSoundNotice(items,now-50_000,new Set(["seen"]),now)?.id,"new");
 assert.equal(freshOrderSoundNotice(items,now-50_000,new Set(["seen","new"]),now),undefined);
 assert.equal(freshOrderSoundNotice([item("new-delivery","DELIVERY",-1000)],now-50_000,new Set(),now)?.id,"new-delivery");
});
test("mute stops the current sound and a fresh order re-arms it",()=>{
 const hook=src("components/nearby-delivery-bell.ts");
 assert.match(hook,/stop\(\);changeState\("muted"\)/);
 assert.match(hook,/if\(armed&&fresh&&fresh.id!==latestAlert\)\{[\s\S]*?changeState\(audio\?\.state==="running"\?"on":"enable"\);play\(\)/);
 const panel=src("components/notification-center.tsx");
 assert.match(panel,/ordersOnly&&!open\)return/);
 assert.match(panel,/Mute delivery sound/);
 assert.match(panel,/Muted until the next new order or delivery update/);
});

test("temporary popup mute also silences the current repeating kitchen or rider offer",()=>{
 const chime=src("components/delivery-chime.tsx");
 assert.match(chime,/if\(mutedKey\.current===key\)return/);
 assert.match(chime,/mutedKey\.current=key;silence\(\)/);
 assert.match(chime,/announcedKey\.current!==key[\s\S]*?newOfferAlertEvent/);
 assert.match(src("components/nearby-delivery-bell.ts"),/dispatchEvent\(new Event\(muteCurrentAlertEvent\)\)/);
});

test("footer inbox keeps one accessible trigger, an upward panel and the shared feed",()=>{
 const account=src("components/account-navigation.tsx"),center=src("components/notification-center.tsx"),css=src("app/compact-footer.css");
 assert.equal((account.match(/placement="dock"/g)||[]).length,1);
 assert.match(center,/placement==="dock"\?"notification-dock":"notification-header"/);
 assert.match(center,/aria-controls=\{panelId\} aria-expanded=\{open\}/);
 assert.match(css,/\.notification-dock>\.updates-panel\s*\{[\s\S]*?position:fixed!important;inset:auto[\s\S]*?--utility-height/);
 assert.match(css,/\.notification-dock>\.app-notification-link\s*\{[\s\S]*?width:44px!important;height:44px!important/);
});
test("home hero has a single search and keeps address and both service destinations",()=>{
 const home=src("components/customer-menu-home.tsx");
 assert.match(home,/pk-discovery-address" href="\/account\/settings#delivery-address"/);
 assert.match(src("components/offer-hero.tsx"),/pk-hero-asap" href="\/asap"/);
 assert.match(src("components/offer-hero.tsx"),/pk-hero-school" href="\/scoofoo\/app"/);
 assert.equal((home.match(/role="search"/g)||[]).length,1);
 assert.doesNotMatch(home,/⌄/);
});
