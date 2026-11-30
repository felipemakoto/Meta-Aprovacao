import { notFound } from "next/navigation";
import { premiumOffer, type PremiumState } from "@/lib/subscriptions/contract";
import Premium from "../premium";
import { PaidPremiumActivation } from "../premium-activation";
import { offerSource } from "@/lib/subscriptions/offer-source";
export const dynamic = "force-dynamic";
export const metadata = { title: "Prévia Premium", robots: { index: false, follow: false } };
export default async function Preview({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const query = await searchParams;
  const confirmed = query.state === "confirmed";
  const state: PremiumState = query.state === "error" ? { kind: "error" } : {
    kind: "ready", access: query.state === "active" || confirmed ? { hasPremium: true, accessUntil: "2026-12-29T15:00:00Z", hasPaidBefore: true } : { hasPremium: false, accessUntil: null, hasPaidBefore: query.state === "returning" },
  };
  const offer = premiumOffer(new Date(query.offer === "regular" ? "2026-11-01T12:00:00Z" : "2026-10-02T12:00:00Z"),state.kind === "ready" ? state.access.hasPaidBefore : true);
  return <Premium state={state} offer={offer} preview source={offerSource(query.origem)} resource={query.recurso} activation={confirmed && <PaidPremiumActivation confirmedAt="preview" preview />} />;
}
