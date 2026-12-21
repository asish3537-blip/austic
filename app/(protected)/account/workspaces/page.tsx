import {requireAuthenticatedUser,roleHome} from "@/lib/auth";
import {redirect} from "next/navigation";
import {WorkspaceManager} from "@/components/workspace-manager";
import {workspaceRoleSchema} from "@/lib/role-workspace-policy";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<{apply?:string}>}){
 const user=await requireAuthenticatedUser();
 if(user.role==="ADMIN")redirect(roleHome(user));
 const parsed=workspaceRoleSchema.safeParse((await searchParams).apply);
 return <WorkspaceManager requestedRole={parsed.success?parsed.data:undefined} back={roleHome(user)}/>;
}
