import Image from "next/image";
import Link from "next/link";
import type {premiumOffer} from "@/lib/subscriptions/contract";
import styles from "./plan-options.module.css";
import ContinueStudy from "./continue-study";
import {checkoutEnabled} from "@/lib/subscriptions/checkout-launch";

export default function PlanOptions({offer,active=false,preview=false,onboarding=false}:{offer:ReturnType<typeof premiumOffer>;active?:boolean;preview?:boolean;onboarding?:boolean}) {
  const money=(value:number)=>value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const study=preview?"/simulados/preview":"/simulados";
  return <div className={styles.plans} aria-label="Planos disponíveis">
    <section className={`${styles.plan} ${styles.free}`} aria-labelledby="free-plan-title">
      <h2 id="free-plan-title">Gratuito</h2>
      <p className={styles.price}>R$ 0<span>sem mensalidade</span></p>
      <ul><li>10 questões por dia</li><li>1 simulado rápido por dia</li><li>Correção com explicações</li></ul>
      {onboarding&&!preview?<ContinueStudy/>:<Link className={styles.primary} href={study}>{onboarding?"Fazer meu simulado grátis":"Continuar estudando"}<Image src="/icons/arrow-right.svg" width={21} height={21} alt=""/></Link>}
      <p className={styles.note}>Sem cartão.</p>
    </section>
    <section className={`${styles.plan} ${styles.premium}`} aria-labelledby="premium-plan-title">
      <p className={styles.label}>{active?"Seu plano está ativo":"Para ir além"}</p><h2 id="premium-plan-title">Premium</h2>
      <p className={styles.price}>{money(offer.monthlyPrice+.99)}<span>por mês, desde a primeira cobrança</span></p>
      <ul>
        <li>Questões e simulados sem limite diário</li>
        <li>Simulados realistas e personalizados</li>
        <li>Plano de estudos e radar de conhecimentos</li>
        <li>Revisão programada com flashcards</li>
        <li>Calendário de provas e inscrições</li>
        <li>Biblioteca de provas anteriores e gabaritos</li>
      </ul>
      {active?<Link className={styles.primary} href="/premium/estudos">Abrir meus recursos Premium<Image src="/icons/arrow-right.svg" width={21} height={21} alt=""/></Link>:checkoutEnabled&&!preview?<Link className={styles.primary} href={onboarding ? "/premium?origem=cadastro" : "/premium"}>Assinar Premium</Link>:<button className={styles.secondary} disabled aria-describedby="premium-coming">{preview?"Contratação indisponível na prévia":"Premium em breve"}</button>}
      {!active&&<p className={styles.note} id="premium-coming">{checkoutEnabled&&!preview?"Assinatura mensal. Cancele quando quiser.":preview?"Prévia ilustrativa. Nenhuma cobrança é criada.":"Assinatura mensal. Contratação ainda indisponível."}</p>}
    </section>
  </div>;
}
