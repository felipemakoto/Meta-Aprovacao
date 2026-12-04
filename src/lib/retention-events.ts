import { analyticsChoiceKey, parseAnalyticsChoice } from "./analytics.ts";

const retentionEvents = [
  "return_direct", "return_email", "return_push", "push_android_granted", "push_android_denied",
  "diagnostic_gate_view", "diagnostic_gate_click", "checkout_payment_page", "checkout_cakto_handoff",
] as const;
export type RetentionEvent = (typeof retentionEvents)[number];

export function isRetentionEvent(value: unknown): value is RetentionEvent {
  return typeof value === "string" && retentionEvents.some(event => event === value);
}

export function recordRetentionEvent(event: RetentionEvent) {
  try {
    if (parseAnalyticsChoice(localStorage.getItem(analyticsChoiceKey)) !== "accepted") return;
    void fetch("/api/study/retention-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "same-origin",
      keepalive: true,
      body: JSON.stringify({ event }),
    }).catch(() => {});
  } catch { /* Analytics must not affect access to study or notification settings. */ }
}
