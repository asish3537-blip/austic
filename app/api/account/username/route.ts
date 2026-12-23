import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {accountUsernameSchema} from "@/lib/auth-validation";
import {prisma} from "@/lib/prisma";
import {rejectCrossOrigin,serviceUnavailable} from "@/lib/http";
import {isLocalAuthMode} from "@/lib/local-auth-mode";
import {readBoundedBody,RequestTooLarge} from "@/lib/request-body";
import {availableWorkspace,workspaceRootId} from "@/lib/role-workspace-policy";

export const dynamic="force-dynamic";
const response=(body:object,status=200)=>NextResponse.json(body,{status,headers:{"Cache-Control":"private, no-store"}});

async function ownerContext() {
  const user=await getCurrentUser();
  if(!user||user.status!=="ACTIVE"||user.role==="ADMIN"||isLocalAuthMode())return null;
  const select={id:true,identityOwnerId:true,username:true,emailVerifiedAt:true,role:true,status:true} as const;
  const source=await prisma.user.findUnique({where:{id:user.id},select});
  if(!source||source.status!=="ACTIVE"||!availableWorkspace(source))return null;
  const owner=await prisma.user.findUnique({where:{id:workspaceRootId(source)},select});
  return owner&&!owner.identityOwnerId&&availableWorkspace(owner)?owner:null;
}

export async function GET() {
  try {
    const owner=await ownerContext();
    if(!owner)return response({error:"Sign in with your connected account."},403);
    return response({username:owner.username,verified:Boolean(owner.emailVerifiedAt)});
  } catch {return serviceUnavailable();}
}

export async function POST(request:Request) {
  const origin=rejectCrossOrigin(request);if(origin)return origin;
  let body:unknown;
  try {body=JSON.parse(await readBoundedBody(request,1024));}
  catch(error){return response({error:"Enter a valid username."},error instanceof RequestTooLarge?413:400);}
  const parsed=accountUsernameSchema.safeParse((body as {username?:unknown}|null)?.username);
  if(!parsed.success)return response({error:parsed.error.issues[0]?.message??"Enter a valid username."},400);
  try {
    const owner=await ownerContext();
    if(!owner||!owner.emailVerifiedAt)return response({error:"Verify your email before choosing a username."},403);
    if(owner.username)return owner.username===parsed.data?response({username:owner.username}):response({error:"Your account already has a username."},409);
    // Set once on the shared identity, never on an independent role profile.
    const result=await prisma.user.updateMany({where:{id:owner.id,identityOwnerId:null,username:null,emailVerifiedAt:{not:null},role:{not:"ADMIN"},status:{in:["ACTIVE","PENDING"]}},data:{username:parsed.data}});
    if(result.count!==1)return response({error:"Your account has changed. Refresh and try again."},409);
    return response({username:parsed.data});
  } catch(error) {
    if(error&&typeof error==="object"&&"code" in error&&error.code==="P2002")return response({error:"That username is taken. Choose another."},409);
    return serviceUnavailable();
  }
}
