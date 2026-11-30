import Link from "next/link";
import { getVerifiedUser } from "@/lib/auth/user";
import styles from "../signup.module.css";
import PlanOptions from "@/app/premium/plan-options";
import {premiumOffer,parseSubscriptionPricing} from "@/lib/subscriptions/contract";
import {readSubscriptionPricing} from "@/lib/data/subscriptions";
import {readPreferences} from "@/lib/data/account-settings";
import type {Preferences} from "@/lib/account/settings-contract";
import RecoverDiagnostic from "./recover-diagnostic";
import StudySetup from "./study-setup";
export const dynamic = "force-dynamic";

export default async function ConfirmedPage() {
  let confirmed = false; let unavailable = false;let active=false;let planUnavailable=false;let hasPaidBefore=true;
  let preferences: Preferences | null = null;
  try { const user=await getVerifiedUser();confirmed=!!user?.email_confirmed_at;
    if (confirmed && user) {
      const [pricing, profile] = await Promise.allSettled([readSubscriptionPricing(user.id).then(parseSubscriptionPricing), readPreferences(user.id)]);
      if (pricing.status === "fulfilled") { active = pricing.value.hasPremium; hasPaidBefore = pricing.value.hasPaidBefore; }
      else planUnavailable = true;
      if (profile.status === "fulfilled") preferences = profile.value;
    }
  } catch { unavailable = true; }
  if(confirmed){
    return <RecoverDiagnostic><section><p className={styles.eyebrow}>E-mail confirmado · Conta pronta</p><h1 className={styles.title}>Prepare seu primeiro treino</h1>
    {preferences ? <StudySetup preferences={preferences}/> : <p><Link className={styles.skip} href="/quiz">Começar diagnóstico</Link></p>}
    {planUnavailable&&<p role="status" className={styles.subtitle}>Não conseguimos consultar seu plano atual. Seus benefícios serão verificados ao iniciar.</p>}
    <PlanOptions offer={premiumOffer(new Date(),hasPaidBefore)} active={active} onboarding/>
    <Link className={styles.skip} href="/dashboard">Ir para Estudos</Link>
  </section></RecoverDiagnostic>;
  }
  return <section>
    <h1 className={styles.title}>{unavailable ? "Tente novamente" : "Confirmação pendente"}</h1>
    <div className={styles.panel}>
      <p>{unavailable ? "Não foi possível verificar sua conta agora. Tente abrir esta página novamente em alguns minutos." : "Abra o link de confirmação no mesmo navegador em que iniciou o cadastro."}</p>
    </div>
    <Link className={styles.skip} href="/login">Entrar na conta</Link>
    <Link className={styles.skip} href="/">Voltar ao início</Link>
  </section>;
}
