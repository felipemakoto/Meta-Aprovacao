import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { InboxEvent, PixNotification } from "@/lib/subscriptions/webhook";

export async function saveWebhookEvents(events: InboxEvent[]) {
  const { error } = await createAdminClient().rpc("receive_cakto_events", { p_events: events })
    .abortSignal(AbortSignal.timeout(3000));
  if (error) throw Error("webhook_storage_unavailable");
}

export async function savePixNotifications(events: PixNotification[]) {
  const { error } = await createAdminClient().rpc("receive_cakto_pix_notifications", { p_events: events })
    .abortSignal(AbortSignal.timeout(3000));
  if (error) throw Error("webhook_storage_unavailable");
}
