import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {hasOnlineCourier} from "@/lib/delivery-availability";
import { withinCustomerDeliveryArea } from "@/lib/customer-service-area";
import {z} from "zod";
const headers = { "Cache-Control": "private, no-store" };
export async function GET(req:Request){
 const user=await getCurrentUser();
 if(!user||user.role!=="CUSTOMER"||user.status!=="ACTIVE")return NextResponse.json({error:"Customer access required."},{status:403});
 const query=new URL(req.url).searchParams;
 const id=query.get("menuId");
 const addressId=query.get("addressId")??undefined;
 if(addressId&&!z.string().uuid().safeParse(addressId).success)return NextResponse.json({error:"Choose a saved delivery address."},{status:400,headers});
 if(!id||!/^[0-9a-f-]{36}$/i.test(id))return NextResponse.json({error:"Choose a menu."},{status:400});
 try{
  const [menu, address] = await Promise.all([
    prisma.menu.findUnique({where:{id},select:{isAvailable:true,kitchen:{select:{city:true,latitude:true,longitude:true,marketplaceRadiusMeters:true,isAcceptingOrders:true,verificationStatus:true}}}}),
    prisma.address.findFirst({ where: { userId: user.id, id: addressId }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }], select: { city: true, latitude: true, longitude: true } }),
  ]);
  if(!menu||!menu.isAvailable||!menu.kitchen.isAcceptingOrders||menu.kitchen.verificationStatus!=="APPROVED")return NextResponse.json({available:false,message:"This menu is currently unavailable."},{headers:{"Cache-Control":"private, no-store"}});
  if (address?.latitude == null || address.longitude == null) {
    return NextResponse.json({ available: false, message: "Add a delivery address with a map pin to check availability." }, { headers });
  }
  const inRange = withinCustomerDeliveryArea(address, menu.kitchen);
  const available = inRange && await hasOnlineCourier(menu.kitchen,address);
  return NextResponse.json({ available, message: available ? "Delivery available" : inRange ? "Currently no delivery agents are online for this kitchen." : "Delivery unavailable for this kitchen and address" }, { headers });
 }catch{return NextResponse.json({error:"Could not check delivery availability. Please refresh."},{status:503});}
}
