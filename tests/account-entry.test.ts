import {test} from "node:test";
import assert from "node:assert/strict";
import {accountUsernameSchema,accountPasswordLoginSchema,registrationSchema} from "../lib/auth-validation";
import {workspaceApplicationSchema} from "../lib/role-workspace-policy";
import {needsWebsiteLogin,isAccountEntryPath} from "../lib/account-entry";
test("app and account entry use minimal chrome",()=>{
  for(const path of ["/app","/app/","/sign-in","/sign-up","/join/mother","/join/delivery"])assert.equal(isAccountEntryPath(path),true);
  for(const path of ["/","/browse","/help","/kitchens","/account/customer",null])assert.equal(isAccountEntryPath(path),false);
});
test("username normalization and restrictions",()=>{
  assert.equal(accountUsernameSchema.parse("  Asish.New_01 "), "asish.new_01");
  for(const value of ["ab","-abc","two words","user@example.com","a".repeat(33),""])assert.equal(accountUsernameSchema.safeParse(value).success,false);
});
test("legacy email client and new username/email clients",()=>{
  const password="SecurePass123";
  assert.deepEqual(accountPasswordLoginSchema.parse({email:"USER@example.com",password}),{identifier:"user@example.com",password});
  assert.deepEqual(accountPasswordLoginSchema.parse({identifier:" USER_1 ",password}),{identifier:"user_1",password});
  assert.deepEqual(accountPasswordLoginSchema.parse({identifier:"USER@example.com",password}),{identifier:"user@example.com",password});
  for(const body of [{identifier:"a",password},{identifier:"user",password:""},{identifier:"user",password:"🌱".repeat(19)}])assert.equal(accountPasswordLoginSchema.safeParse(body).success,false);
});
test("existing password and phone signup plus optional username",()=>{
  const fields={name:"Example User",email:"example@example.com",phone:"9999999999",role:"CUSTOMER",addressLine1:"Example address",locality:"Example",city:"Bhubaneswar",pinCode:"751001"};
  assert.equal(registrationSchema.parse({...fields,password:"SecurePass123",username:" User_2 "}).username,"user_2");
  assert.equal(registrationSchema.parse({...fields,password:"SecurePass123"}).username,undefined);
  assert.equal(registrationSchema.safeParse({...fields,otp:"123456"}).success,true);
  assert.equal(registrationSchema.safeParse({...fields,password:"SecurePass123",otp:"123456"}).success,false);
});

test("website and discovery require login, recovery stays public",()=>{
  for(const path of ["/","/browse/","/asap","/pilot/week","/mother-guide","/delivery-guide","/app-demo","/scoofoo/app"]) assert.equal(needsWebsiteLogin(path),true,path);
  for(const path of ["/sign-in","/sign-up","/forgot-password","/verify-email","/privacy","/help","/app"]) assert.equal(needsWebsiteLogin(path),false,path);
});
test("delivery name is role specific and older applications still work",()=>{
  const data={role:"DELIVERY_AGENT",vehicleType:"Scooter",phone:"9999999999",addressLine1:"Example address",locality:"Example",city:"Bhubaneswar",pinCode:"751001"};
  assert.ok(workspaceApplicationSchema.safeParse(data).success);
  const profile=workspaceApplicationSchema.parse({...data,deliveryName:"  Test Rider "});
  assert.ok(profile.role==="DELIVERY_AGENT" && profile.deliveryName==="Test Rider");
  for(const deliveryName of [" ", "x".repeat(101)]) assert.equal(workspaceApplicationSchema.safeParse({...data,deliveryName}).success,false);
  assert.equal(workspaceApplicationSchema.safeParse({...data,role:"ADMIN"}).success,false);
});

test("kitchen applications require a schedule, menu capacity and contact details",()=>{
  const kitchen={role:"MOTHER",phone:"9999999999",addressLine1:"Example address",locality:"Example",city:"Bhubaneswar",pinCode:"751001",kitchenName:"Family meals",cuisine:"Odia",capacityPerDay:10,availableDays:"Monday",lunchWindow:"12 to 2"};
  const legacy=workspaceApplicationSchema.parse(kitchen);
  assert.ok(legacy.role==="MOTHER");
  assert.equal(legacy.lunchWindow,"12:00 PM to 2:00 PM");
  const weekdays = "Monday, Tuesday, Wednesday, Thursday, Friday";
  const signup = {name:"Example User",email:"example@example.com",password:"SecurePass123"};
  for(const [schema,extra] of [[workspaceApplicationSchema,{}],[registrationSchema,signup]] as const){
    const input = {...kitchen,...extra,availableDays:"Fri, Mon, Tuesday, Thu, Wednesday, Mon",lunchWindow:"11:30 to 14:00"};
    const result=schema.parse(input);
    assert.ok(result.role==="MOTHER");
    assert.equal(result.availableDays,weekdays);
    assert.equal(result.lunchWindow,"11:30 AM to 2:00 PM");
    for(const availableDays of ["","Monday, nonsense","Moonday"]) assert.equal(schema.safeParse({...input,availableDays}).success,false);
    for(const lunchWindow of ["","13:70 to 14:00","12:00 to 12:00","2 PM to 11 AM","25:00 to 26:00"])
      assert.equal(schema.safeParse({...input,lunchWindow}).success,false);
  }
  for(const field of Object.keys(kitchen))assert.equal(workspaceApplicationSchema.safeParse({...kitchen,[field]:undefined}).success,false,field);
  for(const field of ["status","verificationStatus","isAcceptingOrders"])assert.equal(workspaceApplicationSchema.safeParse({...kitchen,[field]:true}).success,false);
});
test("manual signup honours the offers checkbox including mobile opt-out",()=>{
  const data={name:"Example User",email:"example@example.com",phone:"9999999999",role:"CUSTOMER",addressLine1:"Example address",locality:"Example",city:"Bhubaneswar",pinCode:"751001",password:"SecurePass123"};
  assert.equal(registrationSchema.parse({...data,offerEmails:"on"}).offerEmails,"on");
  assert.equal(registrationSchema.parse({...data,offerEmails:"off"}).offerEmails,undefined);
  assert.equal(registrationSchema.parse(data).offerEmails,undefined);
});
