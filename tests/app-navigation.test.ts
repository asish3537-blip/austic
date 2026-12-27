import {test} from "node:test";import assert from "node:assert/strict";
import {activeNavigationIndex,appNavigation,customerBottomNavigation,customerBottomNavigationIndex} from "../lib/app-navigation";
import {translated} from "../lib/ui-translations";
test("customer order tracking and kitchen detail pages retain the right destination",()=>{assert.equal(activeNavigationIndex("CUSTOMER","/customer/purchases"),1);assert.equal(activeNavigationIndex("CUSTOMER","/customer/kitchens/example"),0);assert.equal(activeNavigationIndex("CUSTOMER","/customer/wallet"),2);});
test("Mother menu and orders anchors select different tabs on the same route",()=>{assert.equal(activeNavigationIndex("MOTHER","/mother/dashboard"),0);assert.equal(activeNavigationIndex("MOTHER","/mother/dashboard","#weekly-menu"),1);assert.equal(activeNavigationIndex("MOTHER","/mother/dashboard","#incoming-orders"),2);});
test("courier route selection and compact navigation labels remain role-specific",()=>{assert.equal(activeNavigationIndex("DELIVERY_AGENT","/delivery/dashboard","#delivery-route"),1);assert.equal(activeNavigationIndex("MOTHER","/customer/wallet"),-1);assert.deepEqual(appNavigation.CUSTOMER.map(i=>i.label),["Home","Orders","Paustik Pay","Food shop","Website"]);});
test("food detail routes stay highlighted in Food shop without selecting unrelated pages",()=>{assert.equal(activeNavigationIndex("CUSTOMER","/customer/marketplace/products/example"),3);assert.equal(activeNavigationIndex("CUSTOMER","/notifications"),-1);});
test("customer dock uses the approved destinations and marks the current meal mode",()=>{
  assert.deepEqual(customerBottomNavigation.map(item=>item.label),["Home","Meals","Plans","Paustik Pay","ASAP Delivery"]);
  assert.equal(customerBottomNavigationIndex("/customer/dashboard","once"),1);
  assert.equal(customerBottomNavigationIndex("/customer/dashboard","subscription"),2);
  assert.equal(customerBottomNavigationIndex("/customer/orders",null),-1);
  assert.equal(customerBottomNavigationIndex("/customer/wallet",null),3);
  assert.equal(customerBottomNavigationIndex("/asap",null),4);
  assert.equal(customerBottomNavigationIndex("/help",null),-1);
  for(const language of ["hi","or"] as const)for(const item of customerBottomNavigation)assert.notEqual(translated(item.label,language),item.label);
});
test("every customer navigation destination is translated in Hindi and Odia",()=>{for(const language of ["hi","or"] as const)for(const item of appNavigation.CUSTOMER)assert.notEqual(translated(item.label,language),item.label);});

test("Website is last for each role and tiffin routes never select Website",()=>{
  for(const role of ["CUSTOMER","MOTHER","DELIVERY_AGENT","ADMIN"] as const){
    const last=appNavigation[role].length-1;
    assert.deepEqual(appNavigation[role][last],{label:"Website",icon:"globe",href:"/"});
    assert.equal(activeNavigationIndex(role,"/"),last);
    assert.notEqual(activeNavigationIndex(role,"/school-tiffins"),last);
    assert.notEqual(activeNavigationIndex(role,"/asap"),last);
  }
  for(const hash of ["#school-deliveries","#asap-deliveries"])assert.equal(activeNavigationIndex("DELIVERY_AGENT","/delivery/dashboard",hash),2);
});