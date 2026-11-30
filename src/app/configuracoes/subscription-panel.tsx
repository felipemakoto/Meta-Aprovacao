import Link from "next/link";
import { ArrowUpRight, ChevronRight, CircleHelp, CreditCard, Crown, ExternalLink } from "lucide-react";
import type { AccountPlan } from "@/lib/account/contract";
import { PremiumCatalog } from "../premium-gate";
import styles from "./settings.module.css";

const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "long", timeZone: "America/Sao_Paulo" });

export default function SubscriptionPanel({ plan, until, preview }: {
  plan: AccountPlan;
  until: string | null;
  preview: boolean;
}) {
  const name = plan === "premium" ? "Premium" : plan === "normal" ? "Gratuito" : "Indisponível";

  return <div className={styles.subscription}>
    <div className={styles.planSummary}>
      <span className={styles.planIcon}><Crown size={24} aria-hidden="true" /></span>
      <div>
        <span className={styles.planLabel}>Plano atual</span>
        <strong>{name}</strong>
        {plan === "premium" && until && <p>Acesso até {dateFormat.format(new Date(until))}.</p>}
        {plan === "unknown" && <p>Tente consultar o plano novamente.</p>}
      </div>
    </div>

    <nav className={styles.planLinks} aria-label="Opções de assinatura">
      <Link href={preview ? "/premium/preview" : "/premium"}>
        <CreditCard size={21} aria-hidden="true" />
        <span><strong>Planos e pagamento</strong><small>Compare os planos e consulte seu pagamento.</small></span>
        <ChevronRight size={18} aria-hidden="true" />
      </Link>
      <a href="https://assinatura.cakto.com.br/" target="_blank" rel="noopener noreferrer">
        <ExternalLink size={21} aria-hidden="true" />
        <span><strong>Gerenciar assinatura na Cakto</strong><small>Consulte cobranças ou cancele a renovação. Abre em outra aba.</small></span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </a>
      <Link href="/suporte">
        <CircleHelp size={21} aria-hidden="true" />
        <span><strong>Ajuda com a assinatura</strong><small>Fale com o suporte sobre pagamento, cancelamento ou exclusão da conta.</small></span>
        <ChevronRight size={18} aria-hidden="true" />
      </Link>
    </nav>

    <details className={styles.planResources}>
      <summary>Ver recursos Premium</summary>
      <PremiumCatalog />
    </details>
  </div>;
}
