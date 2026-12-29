import jsQR from "jsqr";
import {parseUpi} from "./upi-address";

export const maxQrImageBytes=5*1024*1024;
export const maxQrImagePixels=16_000_000;

// Decode a locally selected image only; never upload the image or embedded parameters.
// The existing server parser validates the resulting address again on explicit save.
export function decodeUpiPixels(pixels:Uint8ClampedArray,width:number,height:number){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>maxQrImagePixels||pixels.length!==width*height*4)throw Error("Invalid QR image.");
 const decoded=jsQR(pixels,width,height,{inversionAttempts:"attemptBoth"});
 if(!decoded||!/^upi:\/\/pay\?/i.test(decoded.data))throw Error("No valid UPI payment QR found. Enter the UPI ID manually.");
 return parseUpi(decoded.data);
}
export async function decodeUpiImage(file:File){
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||!file.size||file.size>maxQrImageBytes)throw Error("Choose a PNG, JPG or WebP image up to 5 MB.");
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width*bitmap.height>maxQrImagePixels)throw Error("QR image is too large. Crop to the code and try again.");
  const canvas=document.createElement("canvas");
  canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw Error("QR reader unavailable. Enter the UPI ID manually.");
  ctx.drawImage(bitmap,0,0);
  return decodeUpiPixels(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 }finally{bitmap.close();}
}
