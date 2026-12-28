import test from "node:test";
import assert from "node:assert/strict";
import {addressIdentityKey,distinctSavedAddresses} from "../lib/saved-address-identity";
const base={id:"new",isDefault:true,label:"Home",recipientName:"Customer",phone:"+91 98765 43210",addressLine1:"12 Main Street",locality:"Local",city:"City",pinCode:"123456",latitude:20.1234567,longitude:85.1234567};
test("duplicate snapshots are hidden while the default and distinct pins/recipients stay selectable",()=>{
 const duplicate={...base,id:"old",isDefault:false,addressLine1:"12  MAIN STREET",phone:"+919876543210"};
 const unpinned={...duplicate,id:"unpinned",latitude:null,longitude:null};
 const moved={...duplicate,id:"different-pin",latitude:20.1234568};
 const recipient={...duplicate,id:"different-person",recipientName:"Someone Else"};
 const label={...duplicate,id:"other-label",label:"Work"};
 assert.equal(addressIdentityKey(base),addressIdentityKey(duplicate));
 assert.deepEqual(distinctSavedAddresses([base,duplicate,unpinned,moved,recipient,label]).map(a=>a.id),["new","different-pin","different-person","other-label"]);
});
test("a default unpinned address, unit number and exact historical pin are not merged",()=>{
 const unpinned={...base,latitude:null,longitude:null};
 const other={...base,id:"pinned",isDefault:false};
 const unit={...other,id:"unit",addressLine2:"Flat 2"};
 assert.deepEqual(distinctSavedAddresses([unpinned,other,unit]).map(a=>a.id),["new","pinned","unit"]);
});
