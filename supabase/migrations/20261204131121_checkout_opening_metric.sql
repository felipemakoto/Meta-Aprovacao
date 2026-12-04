alter table private.retention_events
  drop constraint retention_events_event_check,
  add constraint retention_events_event_check check (event in (
    'return_direct', 'return_email', 'return_push', 'push_android_granted', 'push_android_denied',
    'diagnostic_gate_view', 'diagnostic_gate_click', 'checkout_payment_page', 'checkout_cakto_handoff'
  ));

create function public.read_checkout_openings(p_days integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'paymentPage', count(distinct user_id) filter (where event = 'checkout_payment_page'),
    'caktoHandoff', count(distinct user_id) filter (where event = 'checkout_cakto_handoff')
  )
  from private.retention_events
  where p_days in (7, 30, 90)
    and local_day >= (now() at time zone 'America/Sao_Paulo')::date - (p_days - 1)
    and event in ('checkout_payment_page', 'checkout_cakto_handoff');
$$;
revoke all on function public.read_checkout_openings(integer) from public, anon, authenticated;
grant execute on function public.read_checkout_openings(integer) to service_role;
