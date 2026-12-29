import test from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import {decodeUpiPixels} from "../lib/upi-qr-image";
function fixture(raw:string){
 const code=QRCode.create(raw,{errorCorrectionLevel:"M"}).modules,scale=5,margin=4,w=(code.size+margin*2)*scale,pixels=new Uint8ClampedArray(w*w*4).fill(255);
 for(let y=0;y<w;y++)for(let x=0;x<w;x++){
  const r=Math.floor(y/scale)-margin,c=Math.floor(x/scale)-margin;
  if(r>=0&&c>=0&&r<code.size&&c<code.size&&code.get(r,c)){const i=(y*w+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=0;}
 }
 return {pixels,w};
}
test("decodes actual QR pixels, extracting only canonical UPI address",()=>{
 const {pixels,w}=fixture("upi://pay?pa=Fixture%40bank&am=99999&pn=Other&cu=INR&url=https%3A%2F%2Fexample.invalid");
 assert.equal(decodeUpiPixels(pixels,w,w),"fixture@bank");
});
test("non-UPI QR and ambiguous payee are denied",()=>{
 for(const raw of ["https://example.invalid","upi://pay?pa=one@bank&pa=two@bank","upi://pay?pa=nope"]){const {pixels,w}=fixture(raw);assert.throws(()=>decodeUpiPixels(pixels,w,w));}
 assert.throws(()=>decodeUpiPixels(new Uint8ClampedArray(4),1,100));
});
