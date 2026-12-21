import test from "node:test";
import assert from "node:assert/strict";
import {cartAdd,cartQuantity,cartSubtotal,lineKey,parseCart,type CartLine} from "../lib/customer-cart";
import {canSwitchWorkspace,workspaceApplicationSchema,sameWorkspaceIdentity} from "../lib/role-workspace-policy";
const meal:CartLine={kind:"meal",id:"e8a81ab7-44a9-4ee5-af3a-535cfbe44b40",name:"Dal",kitchen:"Kitchen",price:100,quantity:1,min:1,max:8,tier:"REGULAR",serviceDate:"2027-01-01",deliveryTime:"12:00",kitchenId:"4d02027d-8dc0-400f-95c8-5aec6a5c581a"};
const product:CartLine={kind:"product",id:"e4a81ab7-44a9-4ee5-af3a-535cfbe44b40",name:"Pickle",kitchen:"Kitchen",price:80,quantity:2,min:2,max:10,unit:"jar"};
test("cart keeps meals and products, prevents duplicates, enforces quantity bounds",()=>{
 let cart=cartAdd(cartAdd([],meal),product);
 assert.equal(cartSubtotal(cart),260);
 cart=cartAdd(cart,meal);assert.equal(cart.length,2);
 cart=cartQuantity(cart,lineKey(meal),3);assert.equal(cartSubtotal(cart),460);
 assert.deepEqual(cartQuantity(cart,lineKey(product),1),cart);
 assert.deepEqual(parseCart([...cart,{...meal,serviceDate:"2027-02-30"},{...product,id:"invalid"}]),cart);
});
test("a role can switch only inside a verified eligible identity, never to admin",()=>{
 const root={id:"root",identityOwnerId:null,role:"CUSTOMER",status:"ACTIVE",emailVerifiedAt:new Date()};
 const partner={...root,id:"kitchen",identityOwnerId:"root",role:"MOTHER",status:"PENDING"};
 assert.equal(canSwitchWorkspace(root,partner,root),true);
 assert.equal(canSwitchWorkspace(partner,root,root),true);
 assert.equal(canSwitchWorkspace(root,{...partner,identityOwnerId:"another"},root),false);
 assert.equal(canSwitchWorkspace(root,{...partner,role:"ADMIN"},root),false);
 assert.equal(canSwitchWorkspace(root,{...partner,status:"SUSPENDED"},root),false);
 assert.equal(canSwitchWorkspace(root,partner,{...root,emailVerifiedAt:null}),false);
 assert.equal(sameWorkspaceIdentity(root,partner),true);
 assert.equal(sameWorkspaceIdentity(root,{id:"other"}),false);
 assert.equal(workspaceApplicationSchema.safeParse({role:"ADMIN"}).success,false);
});
