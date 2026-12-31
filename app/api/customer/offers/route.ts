import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {otherOffers} from "@/lib/current-campaign";
export const dynamic="force-dynamic";
export async function GET(){
 const headers={"Cache-Control":"private, no-store"};
 const user=await getCurrentUser();
 if(!user||user.status!=="ACTIVE"||user.role!=="CUSTOMER")return NextResponse.json({offers:null},{status:403,headers});
 try{return NextResponse.json({offers:await otherOffers(user.id)},{headers})}
 catch{return NextResponse.json({offers:null},{status:503,headers})}
}
