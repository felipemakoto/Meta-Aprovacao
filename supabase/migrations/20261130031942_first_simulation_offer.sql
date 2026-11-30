alter table private.premium_offer_views
  drop constraint premium_offer_views_source_check,
  add constraint premium_offer_views_source_check
    check (source in ('cadastro', 'diagnostico', 'simulado'));

create or replace function public.read_premium_offer_funnel(p_from timestamptz, p_until timestamptz)
returns table (source text, offer_viewers bigint, checkout_users bigint, paid_users bigint)
language sql stable security definer set search_path = '' as $$
  with views_in_period as (
    select * from private.premium_offer_views v where v.viewed_at >= p_from and v.viewed_at < p_until
  ), attributed as (
    select i.user_id, i.reference, v.source, v.viewed_at
    from private.checkout_intents i
    cross join lateral (
      select pv.source, pv.viewed_at
      from private.premium_offer_views pv
      where pv.user_id = i.user_id
        and pv.viewed_at <= i.created_at and pv.viewed_at >= i.created_at - interval '7 days'
      order by pv.viewed_at desc, pv.source
      limit 1
    ) v
    where i.created_at >= p_from and i.created_at < p_until + interval '7 days'
      and v.viewed_at >= p_from and v.viewed_at < p_until
  )
  select s.source,
    (select count(distinct v.user_id) from views_in_period v where v.source = s.source),
    (select count(distinct a.user_id) from attributed a where a.source = s.source),
    (select count(distinct a.user_id) from attributed a
      join private.cakto_payment_checks c on c.intent_reference = a.reference
      where a.source = s.source and c.outcome = 'verified' and c.paid_at <= a.viewed_at + interval '7 days')
  from (values ('cadastro'::text), ('diagnostico'::text), ('simulado'::text)) s(source);
$$;

create function public.is_first_simulation_offer(p_user_id uuid, p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from (
      select a.id, a.premium_config
      from private.simulation_attempts a
      where a.user_id = p_user_id and a.completed_at is not null
      order by a.completed_at, a.id
      limit 1
    ) first_sim
    where first_sim.id = p_id and first_sim.premium_config is null
      and (private.subscription_access(p_user_id)->'hasPremium') = 'false'::jsonb
  );
$$;
revoke all on function public.is_first_simulation_offer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.is_first_simulation_offer(uuid, uuid) to service_role;
