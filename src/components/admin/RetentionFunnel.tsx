import type { RetentionReport } from "@/lib/admin/retention-contract";

const offerLabels = { cadastro: "Após o cadastro", diagnostico: "Após o diagnóstico", simulado: "Após o primeiro simulado" };

const number = new Intl.NumberFormat("pt-BR");
const percentage = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1 });

function Metric({ title, part, total, detail, target }: { title: string; part: number; total: number; detail: string; target?: number }) {
  const rate = total ? part / total : null;
  const below = rate !== null && target !== undefined && rate < target;
  return <div className="min-w-0 border border-[var(--border)] rounded-xl p-4">
    <dt className="text-sm font-semibold">{title}</dt>
    <dd className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <strong className="text-2xl tabular-nums">{rate === null ? "—" : percentage.format(rate)}</strong>
      <span className="text-sm text-[var(--text-secondary)]">{number.format(part)} de {number.format(total)}</span>
    </dd>
    <dd className="mt-2 text-sm text-[var(--text-secondary)]">{detail}</dd>
    {target !== undefined && <dd className={`mt-2 text-sm ${below ? "text-[var(--warn-text)] font-semibold" : "text-[var(--text-secondary)]"}`}>
      {below ? "Abaixo da meta de" : "Meta de"} {percentage.format(target)}
    </dd>}
  </div>;
}

export function RetentionFunnel({ report, range }: { report: RetentionReport | null; range: number }) {
  const m = report?.metrics;
  return <section aria-labelledby="retention-funnel-title" className="space-y-5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-5">
    <div>
      <h2 id="retention-funnel-title" className="font-semibold text-xl">Retenção e conversão</h2>
      <p className="text-sm mt-1 text-[var(--text-secondary)]">Janela de {range} dias. As taxas contam grupos que já tiveram tempo de completar cada etapa.</p>
    </div>
    {!m || !report ? <p role="status" className="text-sm text-[var(--text-secondary)]">Os indicadores de retenção estão indisponíveis no momento.</p> : <>
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Metric title="Cadastro até diagnóstico" part={m.diagnoses} total={m.signups} detail="Primeiro diagnóstico salvo nas 24h após o cadastro." target={.6}/>
        <Metric title="Retorno no dia seguinte" part={m.returnDirect + m.returnEmail + m.returnPush + m.returnUntracked} total={m.returnEligible}
          detail="Conta com atividade de estudo concluída no dia seguinte ao diagnóstico." target={.2}/>
        <Metric title="Permissão de push no Android" part={m.pushGranted} total={m.pushGranted + m.pushDenied}
          detail={`${number.format(m.pushDenied)} com permissão bloqueada. Considera as tentativas medidas.`}/>
        <Metric title="Compra nas primeiras 24 horas" part={m.firstDayPurchases} total={m.firstDayEligible}
          detail="Primeira compra confirmada pela Cakto em até 24 horas após o primeiro diagnóstico salvo."/>
        <Metric title="Compra entre o 3º e o 7º dia" part={m.purchases} total={m.purchaseEligible}
          detail="Primeira compra Premium confirmada após o diagnóstico."/>
        <Metric title="Compra depois de voltar a estudar" part={m.purchasesAfterRepeat} total={m.repeatStudy}
          detail="Primeira compra até o 7º dia, após estudar em outro dia."/>
      </dl>

      <div className="border border-[var(--border)] rounded-xl p-4">
        <h3 className="font-semibold">Da oferta ao pagamento nas primeiras 24 horas</h3>
        <dl className="grid grid-cols-3 gap-3 mt-3 text-sm">
          <div><dt>Viram a oferta</dt><dd className="font-semibold tabular-nums">{number.format(m.firstDayOfferViews)}</dd></div>
          <div><dt>Iniciaram o checkout</dt><dd className="font-semibold tabular-nums">{number.format(m.firstDayCheckouts)}</dd></div>
          <div><dt>Pagaram</dt><dd className="font-semibold tabular-nums">{number.format(m.firstDayOfferPurchases)}</dd></div>
        </dl>
        <p className="text-sm text-[var(--text-secondary)] mt-3">Considera contas que viram a oferta do diagnóstico com cookies de análise ativados.</p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <h3 className="font-semibold">Origem dos retornos</h3>
          <dl className="text-sm divide-y divide-[var(--border)]">
            {[
              ["Acesso direto", m.returnDirect], ["E-mail", m.returnEmail],
              ["Notificação push", m.returnPush], ["Sem origem registrada", m.returnUntracked],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">{label}</dt><dd className="font-semibold tabular-nums">{number.format(Number(value))}</dd>
            </div>)}
          </dl>
        </div>
        <div className="space-y-2">
          <h3 className="font-semibold">Oferta após o diagnóstico</h3>
          <dl className="text-sm divide-y divide-[var(--border)]">
            {[
              ["Diagnósticos salvos", m.diagnosed],
              ["Clicaram para conhecer o plano", m.diagnosticGateClicks], ["Viram a página da oferta", m.diagnosticOfferViews],
            ].map(([label, value]) => <div key={label} className="flex justify-between gap-3 py-2">
              <dt className="text-[var(--text-secondary)]">{label}</dt><dd className="font-semibold tabular-nums">{number.format(Number(value))}</dd>
            </div>)}
          </dl>
        </div>
      </div>

      <div>
        <h3 className="font-semibold mb-2">Da oferta ao pagamento</h3>
        {report.checkoutOpenings && <dl className="mb-3 grid gap-2 text-sm sm:grid-cols-2">
          <div><dt>Abriram o pagamento no site</dt><dd className="font-semibold tabular-nums">{number.format(report.checkoutOpenings.paymentPage)}</dd></div>
          <div><dt>Foram encaminhados para a Cakto</dt><dd className="font-semibold tabular-nums">{number.format(report.checkoutOpenings.caktoHandoff)}</dd></div>
        </dl>}
        <div className="grid gap-3 sm:grid-cols-2">
          {report.offers.map(offer => <div key={offer.source} className="border border-[var(--border)] rounded-xl p-3">
            <h4 className="font-semibold mb-2">{offerLabels[offer.source]}</h4>
            <dl className="grid grid-cols-3 gap-2 text-sm">
              <div><dt>Viram a oferta</dt><dd className="font-semibold tabular-nums">{number.format(offer.offer_viewers)}</dd></div>
              <div><dt>Iniciaram compra</dt><dd className="font-semibold tabular-nums">{number.format(offer.checkout_users)}</dd></div>
              <div><dt>Pagaram</dt><dd className="font-semibold tabular-nums">{number.format(offer.paid_users)}</dd></div>
            </dl>
          </div>)}
        </div>
      </div>
      <p className="text-sm text-[var(--text-secondary)]">Origem, cliques, visualizações e permissão de push dependem dos cookies de análise. As compras contam pagamentos verificados em até sete dias após a oferta.</p>
    </>}
  </section>;
}
