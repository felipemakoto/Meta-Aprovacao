-- Store only the payment code for an existing direct attempt. Payment approval
-- continues through the separate order and subscription verification flow.
create function public.receive_cakto_pix_notifications(p_events jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_events) is distinct from 'array' then raise exception 'invalid_input'; end if;
  if jsonb_array_length(p_events) not between 1 and 25 then raise exception 'invalid_input'; end if;

  update private.direct_checkout_attempts as attempt
  set state = 'awaiting',
      order_id = event."orderId",
      qr_code = event.code,
      qr_expires_at = event."expiresAt",
      payload = null,
      lease = null,
      lease_until = null,
      updated_at = clock_timestamp()
  from jsonb_to_recordset(p_events) as event(
    "orderId" uuid, "productId" text, "offerId" text, reference text,
    "orderedAt" timestamptz, code text, "expiresAt" timestamptz
  )
  join private.checkout_intents as intent
    on intent.reference = event.reference and intent.provider = 'cakto'
   and intent.product_id = event."productId" and intent.offer_id = event."offerId"
   and intent.first_price_cents = 2299 and intent.monthly_price_cents = 2299
  where attempt.reference = intent.reference and attempt.user_id = intent.user_id
    and attempt.method = 'pix' and attempt.state in ('processing', 'unknown', 'awaiting')
    and attempt.qr_code is null and (attempt.order_id is null or attempt.order_id = event."orderId")
    and event."orderId" is not null and event.code ~ '^000201[ -~]+$'
    and octet_length(event.code) between 40 and 4096
    and event."orderedAt" between attempt.created_at and intent.expires_at
    and event."orderedAt" <= clock_timestamp() + interval '1 minute'
    and isfinite(event."expiresAt") and event."expiresAt" > greatest(clock_timestamp(), event."orderedAt");
end$$;

revoke all on function public.receive_cakto_pix_notifications(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.receive_cakto_pix_notifications(jsonb) to service_role;
