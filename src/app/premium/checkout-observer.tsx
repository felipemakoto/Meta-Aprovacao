"use client";
import {useEffect,useRef} from "react";
import {trackCheckout} from "./checkout-events";
import { analyticsChoiceKey, parseAnalyticsChoice } from "@/lib/analytics";
import type { OfferSource } from "@/lib/subscriptions/offer-source";
import { recordRetentionEvent } from "@/lib/retention-events";

export function PaymentPageObserver() {
  useEffect(() => {
    const record = () => recordRetentionEvent("checkout_payment_page");
    record();
    window.addEventListener("meta:analytics-consent", record);
    return () => window.removeEventListener("meta:analytics-consent", record);
  }, []);
  return null;
}

export default function CheckoutObserver({ source = null }: { source?: OfferSource | null } = {}) {
  useEffect(() => {
    if (!source) return;
    function record() {
      try {
        if (parseAnalyticsChoice(localStorage.getItem(analyticsChoiceKey)) !== "accepted") return;
        void fetch("/api/premium/offer-view", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ source }),
          keepalive: true,
          credentials: "same-origin",
        }).catch(() => {});
      } catch { /* The offer remains available when analytics storage is blocked. */ }
    }
    record();
    window.addEventListener("meta:analytics-consent", record);
    return () => window.removeEventListener("meta:analytics-consent", record);
  }, [source]);
  const viewed=useRef(false);
  useEffect(() => {
    if(!viewed.current){viewed.current=true;trackCheckout("checkout_view");}
    const toggle = (event: Event) => {
      const target = event.target;
      if (target instanceof HTMLDetailsElement && target.open && target.dataset.checkoutFaq) {
        trackCheckout("checkout_faq", {item: target.dataset.checkoutFaq});
      }
    };
    const preview = (event: MouseEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-checkout-preview]")) trackCheckout("checkout_preview");
    };
    document.addEventListener("toggle", toggle, true);
    document.addEventListener("click", preview);
    return () => {document.removeEventListener("toggle", toggle, true);document.removeEventListener("click", preview);};
  }, []);
  return null;
}
