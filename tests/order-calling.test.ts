import test from "node:test";
import assert from "node:assert/strict";
import { deliveryPhone, orderContacts } from "../lib/order-calling";

const kitchen = {id:"k",role:"MOTHER",name:"Cook",phone:null,status:"ACTIVE",addresses:[{recipientName:"Cook",phone:"9876543210"}]};
const rider = {...kitchen,id:"r",role:"DELIVERY_AGENT",phone:"9876543211"};
const customer = {id:"c",role:"CUSTOMER"};
const order = {status:"DELIVERY_ASSIGNED",customerId:"c",address:{userId:"c",phone:"9876543212"},mother:{user:kitchen},delivery:{status:"ACCEPTED",agent:{user:rider}}};

test("each participant sees only the other active contacts",()=>{
  assert.deepEqual(orderContacts(order,customer).map(p=>p.phone),["+919876543210","+919876543211"]);
  assert.deepEqual(orderContacts(order,kitchen).map(p=>p.phone),["+919876543212","+919876543211"]);
  assert.deepEqual(orderContacts(order,rider).map(p=>p.phone),["+919876543212","+919876543210"]);
});
test("no disclosure across roles, orders, closed states or unaccepted jobs",()=>{
  for (const status of ["ORDER_PLACED","DELIVERED","FAILED","CANCELLED"]) assert.deepEqual(orderContacts({...order,status},customer),[]);
  for (const viewer of [{...customer,id:"unknown"},{...rider,id:"k"}]) assert.deepEqual(orderContacts(order,viewer),[]);
  const offered = {...order,delivery:{...order.delivery,status:"ASSIGNED"}};
  assert.deepEqual(orderContacts(offered,rider),[]);
  assert.equal(orderContacts(offered,customer).length,1);
  assert.deepEqual(orderContacts({...order,address:{...order.address,userId:"other"}},kitchen),[]);
});
test("recipient and partner contacts stay separate",()=>{
  const other = {...kitchen,addresses:[{recipientName:"Guest",phone:"9876543210"}]};
  assert.equal(orderContacts({...order,mother:{user:other}},customer).length,1);
  assert.equal(deliveryPhone("09876543210"),"+919876543210");
  for (const invalid of [null,"","0000000000","9999999999","9876543210;123","12345"]) assert.equal(deliveryPhone(invalid),null);
});
