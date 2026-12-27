import assert from "node:assert/strict";
import test from "node:test";
import { customerDeliveryBounds, customerDeliveryDistance, deliveryPoint, withinCustomerDeliveryArea } from "../lib/customer-service-area";
import { CUSTOMER_DELIVERY_RADIUS_METERS } from "../lib/marketplace-rules";
import { postcodeResultPoint, postcodeReferencePoint } from "../lib/postcode-location";

const kitchen = { latitude: 20.29, longitude: 85.85, city:"Bhubaneswar", pinCode:"751002" };
// Synthetic offsets from one reference kitchen; not actual customer addresses.
const north = (km:number, pinCode:string) => ({ latitude:kitchen.latitude + km*1000/6371000*180/Math.PI, longitude:kitchen.longitude, city:"Different locality", pinCode });

test("25 km policy accepts 751018 and 751006 across city and PIN labels if coordinates are in range",()=>{
  assert.equal(CUSTOMER_DELIVERY_RADIUS_METERS,25000);
  for(const [km,pin] of [[10,"751018"],[15,"751006"],[20,"751001"],[24.99,"751024"]] as const){
    assert(withinCustomerDeliveryArea(kitchen,north(km,pin)));
    assert(Math.abs(customerDeliveryDistance(kitchen,north(km,pin))!-km*1000)<0.001);
  }
  assert(!withinCustomerDeliveryArea(kitchen,north(25.01,"751002")));
});
test("missing or invalid pins never qualify, even if PIN codes match",()=>{
  for(const wrong of [{latitude:null,longitude:85.85},{latitude:NaN,longitude:85.85},{latitude:91,longitude:85.85},{latitude:20,longitude:181},{latitude:"",longitude:85.85}]){
    assert(!withinCustomerDeliveryArea(kitchen,wrong));
    assert.equal(deliveryPoint(wrong),null);
  }
});
test("geographic DB bounds include nearby points at 25km and exact distance rejects rectangular corners",()=>{
  const bounds=customerDeliveryBounds(kitchen);
  const near=north(24.99,"751018");
  assert(near.latitude<=bounds.latitude.lte && near.latitude>=bounds.latitude.gte);
  assert(!withinCustomerDeliveryArea(kitchen,{latitude:bounds.latitude.lte,longitude:bounds.longitude!.lte}));
});
test("postcode estimation validates country and exact postal code, not partial matches",()=>{
 const result={address_components:[{types:["country"],short_name:"IN"},{types:["postal_code"],long_name:"751018"}],geometry:{location:{lat:20.3,lng:85.8}}};
 assert.deepEqual(postcodeResultPoint("751018",[result]),{latitude:20.3,longitude:85.8});
 assert.equal(postcodeResultPoint("751006",[result]),null);
 assert.equal(postcodeResultPoint("751018",[{...result,partial_match:true}]),null);
 assert.equal(postcodeResultPoint("751018",[{...result,address_components:[{types:["country"],short_name:"US"},{types:["postal_code"],long_name:"751018"}]}]),null);
});

test("pilot PIN references are approximate local points, never an allowlist",()=>{
 const badagada=postcodeReferencePoint("751018")!;
 assert(withinCustomerDeliveryArea(badagada,postcodeReferencePoint("751006")!));
 assert(withinCustomerDeliveryArea(badagada,postcodeReferencePoint("751002")!));
 assert(withinCustomerDeliveryArea(badagada,postcodeReferencePoint("751001")!));
 assert.equal(postcodeReferencePoint("751024"),null);
 assert(withinCustomerDeliveryArea(badagada,{latitude:badagada.latitude+.01,longitude:badagada.longitude,pinCode:"751024"} as typeof badagada));
});

import { courierCoversTrip } from "../lib/courier-area";
test("configured kitchen coverage is enforced symmetrically, with 25km hard cap",()=>{
 const local={...kitchen,marketplaceRadiusMeters:5000};
 assert(withinCustomerDeliveryArea(local,north(4.99,"751002")));
 assert(!withinCustomerDeliveryArea(north(5.01,"751002"),local));
 assert(!withinCustomerDeliveryArea({...kitchen,marketplaceRadiusMeters:99999},north(25.01,"751002")));
});
test("rider must cover both pickup and delivery trip, with no offline or missing-pin matches",()=>{
 const agent={isAvailable:true,serviceCity:"Fixture",serviceLatitude:kitchen.latitude,serviceLongitude:kitchen.longitude,serviceRadiusMeters:5000};
 assert(courierCoversTrip(agent,kitchen,north(4.99,"751002")));
 assert(!courierCoversTrip(agent,kitchen,north(5.01,"751002")));
 assert(!courierCoversTrip(agent,north(5.01,"751002"),north(6,"751002")));
 assert(!courierCoversTrip({...agent,isAvailable:false},kitchen,north(1,"751002")));
 assert(!courierCoversTrip(agent,kitchen,{latitude:null,longitude:0}));
 assert(!courierCoversTrip({...agent,serviceRadiusMeters:26000},kitchen,north(1,"751002")));
});
