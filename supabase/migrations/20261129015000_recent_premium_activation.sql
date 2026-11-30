-- Reveal only when a verified first payment has produced active access.
create function public.read_recent_premium_activation(p_user_id uuid)
returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(p.created_at)
  from private.subscriptions s
  join private.cakto_access_periods p on p.subscription_id = s.id and p.period = 1
  join private.cakto_payment_checks c on c.id = p.first_check_id and c.outcome = 'verified'
  where s.user_id = p_user_id and s.provider = 'cakto' and s.access_policy = 'cakto_30_days'
    and s.access_state = 'granted' and s.last_verified_at <= now()
    and s.access_from <= now() and s.access_until > now()
    and p.revoked_at is null and p.access_from <= now() and p.access_until > now()
    and p.created_at > now() - interval '24 hours' and p.created_at <= now()
    and exists (select 1 from auth.users where id = p_user_id and email_confirmed_at is not null);
$$;
revoke all on function public.read_recent_premium_activation(uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_recent_premium_activation(uuid) to service_role;
