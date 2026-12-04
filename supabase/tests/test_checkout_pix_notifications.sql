do $$
declare
  buyer uuid := gen_random_uuid();
  another_buyer uuid := gen_random_uuid();
  reference text := encode(extensions.gen_random_bytes(32), 'hex');
  attempt jsonb;
  lease uuid := gen_random_uuid();
  order_id uuid := gen_random_uuid();
  notification jsonb;
  rejected boolean;
begin
  if has_function_privilege('anon', 'public.receive_cakto_pix_notifications(jsonb)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.receive_cakto_pix_notifications(jsonb)', 'EXECUTE')
     or not has_function_privilege('service_role', 'public.receive_cakto_pix_notifications(jsonb)', 'EXECUTE') then
    raise exception 'pix_notification_acl';
  end if;

  insert into auth.users(id, email_confirmed_at) values (buyer, clock_timestamp()), (another_buyer, clock_timestamp());
  insert into private.checkout_intents(reference,user_id,provider,product_id,offer_id,checkout_url,first_price_cents,monthly_price_cents,expires_at)
  values(reference,buyer,'cakto','pix-fixture','offer','https://pay.cakto.com.br/fixture',2299,2299,clock_timestamp()+interval '1 hour');
  attempt := public.begin_direct_checkout(buyer,reference,'pix',repeat('x',50),repeat('a',64),lease)->'attempt';

  notification := jsonb_build_object('orderId',order_id,'reference',reference,'productId','pix-fixture','offerId','offer',
    'orderedAt',clock_timestamp(),'code','000201'||repeat('1',80),'expiresAt',clock_timestamp()+interval '15 minutes');
  perform public.receive_cakto_pix_notifications(jsonb_build_array(notification || '{"offerId":"other"}'));
  perform public.receive_cakto_pix_notifications(jsonb_build_array(notification || jsonb_build_object('orderedAt',clock_timestamp()-interval '2 minutes')));
  if public.read_direct_checkout(buyer)->>'state' is distinct from 'processing' then raise exception 'pix_notification_unrelated_order'; end if;

  perform public.receive_cakto_pix_notifications(jsonb_build_array(notification));
  perform public.receive_cakto_pix_notifications(jsonb_build_array(notification || jsonb_build_object('code','000201'||repeat('2',80))));
  rejected := false;
  begin
    perform public.finish_direct_checkout(buyer,(attempt->>'id')::uuid,lease,'unknown');
  exception when raise_exception then
    rejected := sqlerrm = 'payment_state_changed';
  end;
  if not rejected then raise exception 'pix_notification_lost_to_stale_response'; end if;

  attempt := public.read_direct_checkout(buyer);
  if attempt->>'state' is distinct from 'awaiting'
     or attempt->>'order_id' is distinct from order_id::text
     or attempt->>'qr_code' is distinct from notification->>'code'
     or (attempt->>'qr_expires_at')::timestamptz is distinct from (notification->>'expiresAt')::timestamptz
     or attempt->>'payload' is not null
     or public.read_direct_checkout(another_buyer) is not null
     or (private.subscription_access(buyer)->>'hasPremium')::boolean then
    raise exception 'pix_notification_not_bound_to_pending_attempt';
  end if;
end$$;
select 'checkout_pix_notification_sql_passed' as result;
