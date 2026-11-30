import {redirect} from "next/navigation";
import {getVerifiedUser} from "@/lib/auth/user";
import {readSubscriptionAccess} from "@/lib/data/subscriptions";
import {parseSubscriptionAccess} from "@/lib/subscriptions/contract";
import StudyShell from "../study-shell";
import SettingsPanel from "./settings-panel";
import {readStudyEmailReminder} from "@/lib/data/study-email";
import {studyPushConfig} from "@/lib/data/study-push";
export const dynamic="force-dynamic";
export const metadata={title:"Configurações | Meta Aprovação",robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{email?:string}>}){
 const user=await getVerifiedUser();if(!user?.email_confirmed_at)redirect('/login');
 const [access,emailReminder]=await Promise.all([
  readSubscriptionAccess(user.id).then(parseSubscriptionAccess).catch(()=>null),
  readStudyEmailReminder(user.id).catch(()=>null),
 ]);
 const plan=access?(access.hasPremium?'premium':'normal'):'unknown';
 const {email:emailStatus}=await searchParams;
 return <StudyShell active="account" focus menu plain homeHref="/dashboard"><main><SettingsPanel email={user.email??''} pendingEmail={user.new_email} emailStatus={emailStatus} google={user.app_metadata.provider==='google'} plan={plan} until={access?.accessUntil??null} emailReminder={emailReminder} pushKey={studyPushConfig()?.publicKey}/></main></StudyShell>;
}
