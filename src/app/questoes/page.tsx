import { redirect } from "next/navigation";
import { getVerifiedUser } from "@/lib/auth/user";
import Practice from "./practice";
import { readDiagnosticFocus } from "@/lib/data/quiz-results";
import { readPreferences } from "@/lib/data/account-settings";
import { trainingLoginHref, trainingOrigin } from "@/lib/quiz/training-link";
import StudyReturnObserver from "../study-return-observer";
export const dynamic="force-dynamic";
export const metadata={title:"Questões | Meta Aprovação",robots:{index:false,follow:false}};
export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ treino?: string; origem?: string }> }){
  const params = await searchParams;
  const suggested = params.treino === "1";
  const origin = suggested ? trainingOrigin(params.origem) : null;
  let user;try{user=await getVerifiedUser();}catch{return <Practice unavailable />;}
  if(!user?.email_confirmed_at)redirect(suggested ? trainingLoginHref(origin) : "/login");
  if (!suggested) return <><StudyReturnObserver /><Practice /></>;
  const [focus, preferences] = await Promise.all([
    readDiagnosticFocus(user.id).catch(() => null),
    readPreferences(user.id).catch(() => null),
  ]);
  const exam = preferences?.institution;
  return <><StudyReturnObserver origin={origin} /><Practice key="recommended" suggested={{
    subject: focus?.subject ?? preferences?.priorities[0] ?? "matematica",
    topic: focus?.topic ?? "",
    difficulty: "all",
    exam: exam === "etec" || exam === "if" ? exam : "all",
  }}/></>;
}
