create table private.retention_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  event text not null check (event in ('return_direct', 'return_email', 'return_push', 'push_android_granted',
    'push_android_denied', 'diagnostic_gate_view', 'diagnostic_gate_click')),
  local_day date not null,
  recorded_at timestamptz not null,
  primary key (user_id, event, local_day)
);
create index retention_events_date_idx on private.retention_events (local_day, event);
create index quiz_result_owners_saved_at_idx on private.quiz_result_owners (saved_at, user_id);
alter table private.retention_events enable row level security;
revoke all on private.retention_events from public, anon, authenticated, service_role;

create function public.record_retention_event(p_user_id uuid, p_event text)
returns void language sql security definer set search_path = '' as $$
  with clock as (select (now() at time zone 'America/Sao_Paulo')::date as local_day)
  insert into private.retention_events (user_id, event, local_day, recorded_at)
  select id, p_event, clock.local_day, now()
  from auth.users cross join clock where id = p_user_id and email_confirmed_at is not null
    and (p_event not in ('return_direct', 'return_email', 'return_push') or (
      select (min(o.saved_at) at time zone 'America/Sao_Paulo')::date
      from private.quiz_result_owners o where o.user_id = p_user_id
    ) = clock.local_day - 1)
  on conflict (user_id, event, local_day) do update set recorded_at = excluded.recorded_at
    where excluded.event in ('push_android_granted', 'push_android_denied');
$$;

create function public.read_retention_funnel(p_days integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with bounds as (
    select (now() at time zone 'America/Sao_Paulo')::date as today
    where p_days in (7, 30, 90)
  ), cohort as (
    select u.created_at, first_test.saved_at as diagnostic_at
    from bounds b join auth.users u
      on u.created_at >= now() - (p_days + 1) * interval '24 hours' and u.created_at <= now() - interval '24 hours'
    cross join lateral (
      select min(o.saved_at) as saved_at from private.quiz_result_owners o where o.user_id = u.id and o.saved_at <= now()
    ) first_test
  ), first_diagnostics as (
    select recent.user_id as id, first_test.saved_at as diagnostic_at,
      (first_test.saved_at at time zone 'America/Sao_Paulo')::date as diagnostic_day, b.today
    from bounds b
    cross join lateral (
      select distinct o.user_id from private.quiz_result_owners o
      where o.saved_at >= ((b.today - (p_days + 7))::timestamp at time zone 'America/Sao_Paulo') and o.saved_at <= now()
    ) recent
    cross join lateral (
      select min(o.saved_at) as saved_at from private.quiz_result_owners o where o.user_id = recent.user_id
    ) first_test
    where first_test.saved_at >= ((b.today - (p_days + 7))::timestamp at time zone 'America/Sao_Paulo')
  ), diagnosed as (
    select c.*,
      c.diagnostic_day < c.today - 1 and c.diagnostic_day >= c.today - (p_days + 1) as return_mature,
      c.diagnostic_day + 7 < c.today as purchase_mature,
      ((c.diagnostic_day + 1)::timestamp at time zone 'America/Sao_Paulo') as d1,
      ((c.diagnostic_day + 2)::timestamp at time zone 'America/Sao_Paulo') as d2,
      ((c.diagnostic_day + 3)::timestamp at time zone 'America/Sao_Paulo') as d3,
      ((c.diagnostic_day + 8)::timestamp at time zone 'America/Sao_Paulo') as d8
    from first_diagnostics c
  ), study_return as (
    select d.id, coalesce(channel.event, 'untracked') as source
    from diagnosed d
    left join lateral (
      select e.event from private.retention_events e
      where e.user_id = d.id and e.local_day = d.diagnostic_day + 1
        and e.event in ('return_direct', 'return_email', 'return_push')
      order by (e.event = 'return_direct'), e.recorded_at, e.event
      limit 1
    ) channel on true
    where d.return_mature and (
      exists(select 1 from private.practice_attempts a where a.user_id = d.id and a.completed_at >= d.d1 and a.completed_at < d.d2)
      or exists(select 1 from private.simulation_attempts a where a.user_id = d.id and a.completed_at >= d.d1 and a.completed_at < d.d2)
      or exists(select 1 from private.quiz_result_owners o where o.user_id = d.id and o.saved_at >= d.d1 and o.saved_at < d.d2)
    )
  ), diagnostic_offer as (
    select d.id,
      exists(select 1 from private.retention_events e where e.user_id = d.id and e.event = 'diagnostic_gate_view' and e.recorded_at >= d.diagnostic_at) as saw_gate,
      exists(select 1 from private.retention_events e where e.user_id = d.id and e.event = 'diagnostic_gate_click' and e.recorded_at >= d.diagnostic_at) as clicked,
      exists(select 1 from private.premium_offer_views v where v.user_id = d.id and v.source = 'diagnostico' and v.viewed_at >= d.diagnostic_at) as saw_offer
    from diagnosed d where d.diagnostic_day >= d.today - (p_days - 1)
  ), push_latest as (
    select distinct on (e.user_id) e.event
    from private.retention_events e cross join bounds b
    where e.local_day >= b.today - (p_days - 1) and e.local_day <= b.today
      and e.event in ('push_android_granted', 'push_android_denied')
    order by e.user_id, e.recorded_at desc, e.event
  ), first_payment as (
    select d.*, payment.first_paid
    from diagnosed d
    cross join lateral (
      select min(c.paid_at) as first_paid
      from private.checkout_intents i join private.cakto_payment_checks c on c.intent_reference = i.reference
      where i.user_id = d.id and i.provider = 'cakto' and c.outcome = 'verified'
    ) payment
    where d.purchase_mature or (
      d.diagnostic_at >= now() - (p_days + 1) * interval '24 hours'
      and d.diagnostic_at <= now() - interval '24 hours'
    )
  ), first_day as (
    select d.*, d.diagnostic_at + interval '24 hours' as closes_at
    from first_payment d
    where d.diagnostic_at >= now() - (p_days + 1) * interval '24 hours'
      and d.diagnostic_at <= now() - interval '24 hours'
      and (d.first_paid is null or d.first_paid >= d.diagnostic_at)
  ), first_day_offer as (
    select d.*, offer.first_view
    from first_day d
    cross join lateral (
      select min(v.viewed_at) as first_view
      from private.premium_offer_views v
      where v.user_id = d.id and v.source = 'diagnostico'
        and v.viewed_at >= d.diagnostic_at and v.viewed_at < d.closes_at
    ) offer
  ), first_day_checkout as (
    select d.id,
      bool_or(c.intent_reference is not null) as paid
    from first_day_offer d
    join private.checkout_intents i on i.user_id = d.id and i.provider = 'cakto'
      and i.created_at >= d.first_view and i.created_at < d.closes_at
    left join private.cakto_payment_checks c on c.intent_reference = i.reference
      and c.outcome = 'verified' and c.paid_at = d.first_paid
      and c.paid_at >= i.created_at and c.paid_at < d.closes_at
    group by d.id
  ), purchase_followup as (
    select d.id, d.d3, d.d8, d.first_paid, study.first_return
    from first_payment d
    cross join lateral (
      select min(activity.at) as first_return
      from (
        select a.completed_at as at from private.practice_attempts a
          where a.user_id = d.id and a.completed_at >= d.d1 and a.completed_at < d.d8
        union all
        select a.completed_at from private.simulation_attempts a
          where a.user_id = d.id and a.completed_at >= d.d1 and a.completed_at < d.d8
        union all
        select o.saved_at from private.quiz_result_owners o
          where o.user_id = d.id and o.saved_at >= d.d1 and o.saved_at < d.d8
      ) activity
    ) study
    where d.purchase_mature
  )
  select jsonb_build_object(
    'signups', (select count(*) from cohort),
    'diagnoses', (select count(*) from cohort where diagnostic_at >= created_at and diagnostic_at <= created_at + interval '24 hours'),
    'diagnosed', (select count(*) from diagnostic_offer),
    'diagnosticGateViews', (select count(*) from diagnostic_offer where saw_gate),
    'diagnosticGateClicks', (select count(*) from diagnostic_offer where clicked),
    'diagnosticOfferViews', (select count(*) from diagnostic_offer where saw_offer),
    'returnEligible', (select count(*) from diagnosed where return_mature),
    'returnDirect', (select count(*) from study_return where source = 'return_direct'),
    'returnEmail', (select count(*) from study_return where source = 'return_email'),
    'returnPush', (select count(*) from study_return where source = 'return_push'),
    'returnUntracked', (select count(*) from study_return where source = 'untracked'),
    'pushGranted', (select count(*) from push_latest where event = 'push_android_granted'),
    'pushDenied', (select count(*) from push_latest where event = 'push_android_denied'),
    'firstDayEligible', (select count(*) from first_day),
    'firstDayPurchases', (select count(*) from first_day where first_paid >= diagnostic_at and first_paid < closes_at),
    'firstDayOfferViews', (select count(*) from first_day_offer where first_view is not null),
    'firstDayCheckouts', (select count(*) from first_day_checkout),
    'firstDayOfferPurchases', (select count(*) from first_day_checkout where paid),
    'purchaseEligible', (select count(*) from purchase_followup),
    'purchases', (select count(*) from purchase_followup where first_paid >= d3 and first_paid < d8),
    'repeatStudy', (select count(*) from purchase_followup where first_return is not null),
    'purchasesAfterRepeat', (select count(*) from purchase_followup where first_paid >= first_return and first_paid < d8)
  ) from bounds;
$$;

revoke all on function public.record_retention_event(uuid, text), public.read_retention_funnel(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.record_retention_event(uuid, text), public.read_retention_funnel(integer) to service_role;
