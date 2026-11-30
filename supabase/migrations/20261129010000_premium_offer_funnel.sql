create table private.premium_offer_views (
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('cadastro', 'diagnostico')),
  hour timestamptz not null,
  viewed_at timestamptz not null,
  primary key (user_id, source, hour)
);
create index premium_offer_views_time_idx on private.premium_offer_views (viewed_at);
alter table private.premium_offer_views enable row level security;
revoke all on private.premium_offer_views from public, anon, authenticated, service_role;

create function public.record_premium_offer_view(p_user_id uuid, p_source text)
returns void language sql security definer set search_path = '' as $$
  insert into private.premium_offer_views (user_id, source, hour, viewed_at)
  values (p_user_id, p_source, date_trunc('hour', statement_timestamp()), statement_timestamp())
  on conflict do nothing;
$$;

-- Credit each purchase attempt to the most recent recorded source in the preceding seven days.
-- Counts are unique accounts per source. A payment must be verified by the existing Cakto pipeline.
create function public.read_premium_offer_funnel(p_from timestamptz, p_until timestamptz)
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
  from (values ('cadastro'::text), ('diagnostico'::text)) s(source);
$$;

revoke all on function public.record_premium_offer_view(uuid, text) from public, anon, authenticated;
revoke all on function public.read_premium_offer_funnel(timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.record_premium_offer_view(uuid, text) to service_role;
grant execute on function public.read_premium_offer_funnel(timestamptz, timestamptz) to service_role;
