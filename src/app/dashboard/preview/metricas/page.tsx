import { notFound } from "next/navigation";
import { RetentionFunnel } from "@/components/admin/RetentionFunnel";
import type { RetentionReport } from "@/lib/admin/retention-contract";
import "../../../admin/admin.css";

const sample: RetentionReport = {
  metrics: {
    signups: 120, diagnoses: 66, diagnosed: 73, diagnosticGateViews: 36, diagnosticGateClicks: 22,
    diagnosticOfferViews: 19, returnEligible: 70, returnDirect: 5, returnEmail: 2, returnPush: 3,
    returnUntracked: 2, pushGranted: 14, pushDenied: 6, purchaseEligible: 58, purchases: 4,
    repeatStudy: 27, purchasesAfterRepeat: 3,
    firstDayEligible: 67, firstDayPurchases: 4, firstDayOfferViews: 15, firstDayCheckouts: 6, firstDayOfferPurchases: 3,
  },
  offers: [
    { source: "cadastro", offer_viewers: 29, checkout_users: 11, paid_users: 4 },
    { source: "diagnostico", offer_viewers: 19, checkout_users: 8, paid_users: 3 },
    { source: "simulado", offer_viewers: 12, checkout_users: 5, paid_users: 2 },
  ],
};

export default function MetricsPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <main className="admin-theme min-h-screen p-4 md:p-8">
    <div className="mx-auto max-w-6xl space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">Prévia com dados ilustrativos</p>
      <RetentionFunnel report={sample} range={30} />
    </div>
  </main>;
}
