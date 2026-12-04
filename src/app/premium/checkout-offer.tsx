import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, ChevronDown, CreditCard, Timer } from "lucide-react";
import {premiumMonthlyTotal} from "@/lib/subscriptions/contract";
import {checkoutEnabled} from "@/lib/subscriptions/checkout-launch";
import CheckoutAction from "./checkout-action";
import CheckoutObserver from "./checkout-observer";
import {checkoutVariant} from "./checkout-events";
import styles from "./checkout.module.css";
import type { OfferSource } from "@/lib/subscriptions/offer-source";

const diagnosticCopy = {
  reviews: {
    title: "Revise os assuntos do seu diagnóstico",
    description: "Revise seus erros com flashcards que se adaptam à sua dificuldade.",
  },
  realistic: {
    title: "Pratique no ritmo da sua prova",
    description: "Depois do diagnóstico, treine com simulados cronometrados no formato da ETEC ou do IFSP e confira a correção ao terminar.",
  },
};
const simulationCopy = {
  reviews: {
    title: "Leve a revisão do simulado adiante",
    description: "Reveja os assuntos que mais apareceram nos seus erros. Os flashcards do Premium voltam em intervalos ajustados à sua dificuldade.",
  },
  realistic: {
    title: "Seu próximo treino pode ter formato de prova",
    description: "Treine com simulados cronometrados no formato da ETEC ou do IFSP e confira as explicações ao terminar.",
  },
};

export default function CheckoutOffer({preview=false,integrated=false,source=null,resource}:{preview?:boolean;integrated?:boolean;source?:OfferSource|null;resource?:string|string[]}) {
  const money=(value:number)=>value.toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
  const context = (source === "diagnostico" || source === "simulado") && (resource === "reviews" || resource === "realistic")
    ? (source === "simulado" ? simulationCopy : diagnosticCopy)[resource]
    : null;
  return <main className={styles.checkout} data-checkout-variant={checkoutVariant}>
    {!preview&&<CheckoutObserver source={source}/>}
    <header className={styles.heading}>
      <h1>{context?.title ?? "Mais prática. Mais direção."}</h1>
      <p>{context?.description ?? "Questões sem limite diário, simulados e um plano para organizar sua preparação para ETEC e IF."}</p>
    </header>
    <div className={styles.layout}>
      <aside className={styles.summary} aria-labelledby="payment-title" id="resumo">
        <div className={styles.plan}>
          <div className={styles.planPrice}>
            <h2 id="payment-title">Meta Aprovação Premium</h2>
            <p className={styles.price}>{money(premiumMonthlyTotal)}<span>por mês</span></p>
            <p className={styles.billing}>Renovação mensal até o cancelamento.</p>
          </div>
          <div className={styles.planActions}>
            <p className={styles.paymentMethod}><CreditCard size={18} aria-hidden="true"/>Pix e cartão pela Cakto</p>
            <p className={styles.responsible}>Menor de idade? Assine com um responsável.</p>
            {preview ? (
              <Link className={styles.previewCheckout} href="/premium/pagamento/preview">Ver contratação <ArrowRight size={18} aria-hidden="true"/></Link>
            ) : checkoutEnabled ? (
              <CheckoutAction mobileSummary total={money(premiumMonthlyTotal)} integrated={integrated}/>
            ) : <button className={styles.disabled} disabled>Premium em breve</button>}
            <Link className={styles.continueFree} href={preview ? "/dashboard/preview" : "/dashboard"}>Continuar no Gratuito <ArrowRight size={17} aria-hidden="true"/></Link>
          </div>
        </div>
        <details className={`${styles.resources} ${styles.faq}`} data-checkout-faq="subscription">
          <summary>Dúvidas sobre a assinatura <ChevronDown size={18} aria-hidden="true"/></summary>
          <div className={styles.resourceContent}>
          <details data-checkout-faq="renewal"><summary>Como funciona a renovação?</summary><p>O valor informado vale desde a primeira cobrança. No cartão, a renovação usa a autorização dada no checkout. No Pix, siga as instruções da Cakto para renovar. O acesso acompanha os pagamentos confirmados.</p></details>
          <details data-checkout-faq="cancel"><summary>Como cancelo a assinatura?</summary><p>Solicite o cancelamento de futuras renovações pelo <Link href="/suporte">suporte da Meta Aprovação</Link>, informando o e-mail da compra e a referência do pedido. Cancelamento e reembolso são pedidos diferentes. Consulte as condições nos <Link href="/termos">termos de uso</Link>.</p></details>
          <details data-checkout-faq="access"><summary>Quando o Premium é liberado?</summary><p>Após a confirmação e vinculação do pagamento à sua conta. Use na Cakto o mesmo e-mail da Meta Aprovação. Se já pagou e o acesso ainda não apareceu, fale com o suporte antes de pagar novamente.</p></details>
          <details data-checkout-faq="refund"><summary>E se eu precisar de reembolso?</summary><p>Fale com o <Link href="/suporte">suporte</Link> usando o e-mail da compra e a referência do pedido. Consulte as condições nos <Link href="/termos">termos de uso</Link>.</p></details>
          </div>
        </details>
        <p className={styles.legal}><Link href="/termos">Termos de uso</Link><Link href="/privacidade">Privacidade</Link><Link href="/suporte">Preciso de ajuda</Link></p>
      </aside>
      <div className={styles.story}>
        <section aria-labelledby="benefits-title"><h2 id="benefits-title">Um próximo passo para cada estudo.</h2>
          <ul className={styles.benefits}>
            <li><BookOpen size={22} aria-hidden="true"/><div><strong>Pratique no seu ritmo</strong><p>Questões e simulados sem limite diário, com correção e explicações.</p></div></li>
            <li><CalendarDays size={22} aria-hidden="true"/><div><strong>Organize o que estudar e revisar</strong><p>Use o plano, o calendário e o radar para escolher o que estudar. Retome os erros com flashcards.</p></div></li>
            <li><Timer size={22} aria-hidden="true"/><div><strong>Treine para a sua prova</strong><p>Simulados realistas e personalizados, além da biblioteca de provas e gabaritos oficiais.</p></div></li>
          </ul>
          <details className={styles.resources} data-checkout-faq="resources">
            <summary>Ver todos os recursos incluídos <ChevronDown size={18} aria-hidden="true"/></summary>
            <div className={styles.resourceContent}>
              <p>O Premium inclui tudo do Gratuito.</p>
              <dl>
                <div><dt>Prática</dt><dd><ul>
                  <li>Questões e simulados sem limite diário.</li>
                  <li>Simulados cronometrados no formato da prova, com opção de marcar questões para rever antes de entregar.</li>
                  <li>Simulados por matéria e treinos personalizados por assunto e dificuldade.</li>
                  <li>Provas anteriores com gabaritos oficiais.</li>
                </ul></dd></div>
                <div><dt>Revisão</dt><dd><ul>
                  <li>Flashcards que voltam em intervalos ajustados à sua dificuldade.</li>
                  <li>Cartões dos seus erros, com filtro por matéria e assunto.</li>
                  <li>Histórico de revisões com a próxima data de cada cartão.</li>
                </ul></dd></div>
                <div><dt>Acompanhamento</dt><dd><ul>
                  <li>Radar de conhecimentos e diagnóstico para identificar o que priorizar.</li>
                  <li>Acertos por matéria, assunto e dificuldade, com filtro por período.</li>
                </ul></dd></div>
                <div><dt>Planejamento</dt><dd><ul>
                  <li>Plano de estudos com sessões que cabem no tempo disponível.</li>
                  <li>Calendário de estudos exportável com lembretes.</li>
                </ul></dd></div>
              </dl>
            </div>
          </details>
        </section>
        <section className={styles.preview} aria-labelledby="preview-title"><h2 id="preview-title">Veja a revisão por dentro.</h2><p>Uma questão, a explicação e a próxima revisão no seu tempo.</p><figure><Image src="/images/premium-review-card.png" alt="Cartão real da revisão: questão de Geografia sobre escala de mapas, alternativas e controle para revelar a resposta." width={736} height={512} sizes="(max-width: 959px) 90vw, 500px"/><figcaption>Interface real da Meta Aprovação. O conteúdo varia conforme seus estudos.</figcaption></figure><Link href="/quiz" data-checkout-preview>Experimentar uma questão gratuitamente</Link></section>
        <section className={styles.compare} aria-labelledby="compare-title"><h2 id="compare-title">O que muda no Premium?</h2><dl><div><dt>Gratuito</dt><dd>10 questões por dia e 1 simulado rápido por dia. Correção, histórico e estatísticas incluídos.</dd></div><div><dt>Premium</dt><dd>Tudo do Gratuito, sem limite diário de questões e simulados, com os recursos de planejamento, revisão e organização.</dd></div></dl></section>
      </div>
    </div>
  </main>;
}
