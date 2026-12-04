import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getVerifiedUser } from "@/lib/auth/user";
import { readSubscriptionPricing } from "@/lib/data/subscriptions";
import { loadPremium, premiumOffer } from "@/lib/subscriptions/contract";
import Premium from "./premium";
import {directCheckoutNewPaymentsEnabled} from "@/lib/subscriptions/direct-config";
import { offerSource } from "@/lib/subscriptions/offer-source";
import RecentPremiumActivation from "./recent-premium-activation";
export const dynamic = "force-dynamic";
export const metadata = { title: "Premium | Meta Aprovação", robots: { index: false, follow: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ origem?: string | string[]; recurso?: string | string[] }> }) {
  const user = getVerifiedUser();
  const state = await loadPremium({
    user: async () => { const verified = await user; return verified?.email_confirmed_at ? verified.id : null; },
    read: readSubscriptionPricing,
  });
  if (state.kind === "login") redirect("/login");
  const { origem, recurso } = await searchParams;
  const source = offerSource(origem);
  const verified = await user;
  const activeUser = state.kind === "ready" && state.access.hasPremium ? verified : null;
  return <Premium state={state} offer={premiumOffer(new Date(), state.kind === "ready" ? state.access.hasPaidBefore : true)} integrated={!!verified?.email_confirmed_at&&directCheckoutNewPaymentsEnabled(verified.id)} source={source} resource={recurso}
    activation={activeUser && <Suspense fallback={null}><RecentPremiumActivation userId={activeUser.id} /></Suspense>} />;
}
