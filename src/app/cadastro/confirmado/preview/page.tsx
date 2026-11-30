import {notFound} from "next/navigation";
import PlanOptions from "@/app/premium/plan-options";
import {premiumOffer} from "@/lib/subscriptions/contract";
import styles from "../../signup.module.css";
import { preferenceDefaults } from "@/lib/account/settings-contract";
import StudySetup from "../study-setup";
export const dynamic="force-dynamic";
export default async function Page({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}) {
  if(process.env.NODE_ENV!=="development")notFound();
  const query=await searchParams;
  return <section><p className={styles.eyebrow}>E-mail confirmado · Conta pronta</p><h1 className={styles.title}>Prepare seu primeiro treino</h1>
    <StudySetup preferences={preferenceDefaults} preview/>
    <PlanOptions offer={premiumOffer(new Date(),query.state==="returning")} onboarding preview/>
    <p className={styles.note}>Prévia local. Nenhum cadastro ou pagamento é criado.</p>
  </section>;
}
