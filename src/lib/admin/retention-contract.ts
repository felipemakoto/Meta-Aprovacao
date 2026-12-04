import { offerSource, type OfferSource } from "../subscriptions/offer-source.ts";

const fields = [
  "signups", "diagnoses", "diagnosed", "diagnosticGateViews", "diagnosticGateClicks", "diagnosticOfferViews",
  "returnEligible", "returnDirect", "returnEmail", "returnPush", "returnUntracked",
  "pushGranted", "pushDenied", "purchaseEligible", "purchases", "repeatStudy", "purchasesAfterRepeat",
  "firstDayEligible", "firstDayPurchases", "firstDayOfferViews", "firstDayCheckouts", "firstDayOfferPurchases",
] as const;

export type RetentionMetrics = Record<(typeof fields)[number], number>;
export type OfferStep = { source: OfferSource; offer_viewers: number; checkout_users: number; paid_users: number };
export type RetentionReport = { metrics: RetentionMetrics; offers: OfferStep[]; checkoutOpenings?: { paymentPage: number; caktoHandoff: number } };

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function toRetentionReport(metrics: unknown, offers: unknown, openings?: unknown): RetentionReport | null {
  if (!metrics || typeof metrics !== "object" || !Array.isArray(offers) || (offers.length !== 2 && offers.length !== 3)) return null;
  const counts = metrics as Record<string, unknown>;
  if (!fields.every(field => isCount(counts[field]))) return null;
  const valid = counts as RetentionMetrics;
  const returns = valid.returnDirect + valid.returnEmail + valid.returnPush + valid.returnUntracked;
  if (valid.diagnoses > valid.signups || returns > valid.returnEligible || valid.purchases > valid.purchaseEligible ||
      valid.repeatStudy > valid.purchaseEligible || valid.purchasesAfterRepeat > valid.repeatStudy ||
      valid.firstDayPurchases > valid.firstDayEligible || valid.firstDayOfferViews > valid.firstDayEligible ||
      valid.firstDayCheckouts > valid.firstDayOfferViews ||
      valid.firstDayOfferPurchases > Math.min(valid.firstDayCheckouts, valid.firstDayPurchases) ||
      Math.max(valid.diagnosticGateViews, valid.diagnosticGateClicks, valid.diagnosticOfferViews) > valid.diagnosed) return null;
  if (!offers.every(row => row && offerSource(row.source) &&
      isCount(row.offer_viewers) && isCount(row.checkout_users) && isCount(row.paid_users) &&
      row.paid_users <= row.checkout_users && row.checkout_users <= row.offer_viewers) ||
      new Set(offers.map(row => row.source)).size !== offers.length ||
      !offers.some(row => row.source === "cadastro") || !offers.some(row => row.source === "diagnostico")) return null;
  const checkout = openings && typeof openings === "object" && "paymentPage" in openings && "caktoHandoff" in openings
    && isCount(openings.paymentPage) && isCount(openings.caktoHandoff)
    ? { paymentPage: openings.paymentPage, caktoHandoff: openings.caktoHandoff } : undefined;
  return { metrics: Object.fromEntries(fields.map(field => [field, valid[field]])) as RetentionMetrics,
    ...(checkout ? {checkoutOpenings: checkout} : {}),
    offers: offers.map(({ source, offer_viewers, checkout_users, paid_users }) => ({ source, offer_viewers, checkout_users, paid_users })) };
}
