import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {getProductCatalog} from "@/lib/food-marketplace";
import {z} from "zod";
export async function GET(request:Request){const u=await getCurrentUser();if(!u||u.role!=="CUSTOMER"||u.status!=="ACTIVE")return NextResponse.json({error:"Customer access required."},{status:403});const addressId=new URL(request.url).searchParams.get("addressId")??undefined;if(addressId&&!z.string().uuid().safeParse(addressId).success)return NextResponse.json({error:"Choose a saved address."},{status:400});return NextResponse.json(await getProductCatalog(u.id,true,addressId),{headers:{"Cache-Control":"private, no-store"}});}
