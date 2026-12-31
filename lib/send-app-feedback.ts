"use server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {z} from "zod";

export async function sendAppFeedback(_:string,form:FormData){
  const user=await getCurrentUser();
  if(!user||user.status!=="ACTIVE"||user.role==="ADMIN")return "Please sign in to your active account.";
  const input=z.object({
    topic:z.enum(["App review","Navigation","Meals & menus","ASAP Delivery","Checkout","Sign-in","Other"]),
    rating:z.enum(["1","2","3","4","5"]),
    note:z.string().trim().min(3).max(600)
  }).safeParse({topic:form.get("topic"),rating:form.get("rating"),note:form.get("note")});
  if(!input.success)return "Choose a rating and add a short comment.";
  const {topic,rating,note}=input.data;
  try{
    return await prisma.$transaction(async tx=>{
      const recent=await tx.complaint.count({where:{userId:user.id,category:{startsWith:"App feedback · "},createdAt:{gte:new Date(Date.now()-3600000)}}});
      if(recent>=5)return "You've reached the feedback limit. Please try again in an hour.";
      await tx.complaint.create({data:{userId:user.id,category:"App feedback · "+topic,description:rating+"/5 · "+user.role+" · "+note}});
      return "saved";
    },{isolationLevel:"Serializable"});
  }catch{return "Feedback could not be saved. Please try again.";}
}