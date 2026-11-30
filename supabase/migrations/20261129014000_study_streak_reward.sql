create table private.study_streak_rewards (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_from timestamptz not null,
  access_until timestamptz generated always as (((access_from at time zone 'UTC') + interval '72 hours') at time zone 'UTC') stored
);
alter table private.study_streak_rewards enable row level security;
revoke all on private.study_streak_rewards from public, anon, authenticated, service_role;

create or replace function public.read_study_routine(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with calendar as (
    select (now() at time zone 'America/Sao_Paulo')::date as today
  ), practices as (
    select completed_at from private.practice_attempts
    where user_id = p_user_id and completed_at <= now()
  ), activity as (
    select completed_at from practices
    union all
    select completed_at from private.simulation_attempts
    where user_id = p_user_id and completed_at <= now()
    union all
    select r.completed_at
    from private.quiz_result_owners o
    join private.guest_quiz_results r on r.attempt_id = o.attempt_id
    where o.user_id = p_user_id and r.completed_at <= now()
  ), days as (
    select distinct (completed_at at time zone 'America/Sao_Paulo')::date as day from activity
  ), spans as (
    select count(*) as length, max(day) as last_day
    from (select day, day - row_number() over (order by day)::integer as span from days) ordered
    group by span
  )
  select jsonb_build_object(
    'answeredToday', (select count(*) from practices where completed_at >= (today::timestamp at time zone 'America/Sao_Paulo')),
    'streak', coalesce((select length from spans where last_day >= today - 1), 0),
    'bestStreak', coalesce((select max(length) from spans), 0),
    'rewardUntil', (select access_until from private.study_streak_rewards where user_id = p_user_id)
  )
  from calendar
  where exists (select 1 from auth.users where id = p_user_id and email_confirmed_at is not null);
$$;

-- Extend the access check using an independent, finite grant. Paid records stay untouched.
create or replace function private.subscription_access(p_user_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t timestamptz := clock_timestamp(); until_at timestamptz;
begin
  if not exists(select 1 from auth.users where id = p_user_id and email_confirmed_at is not null) then
    raise exception 'login_required';
  end if;
  select max(case when s.access_policy = 'legacy' then s.access_until else
    (with recursive covered(until_at) as (
      select p.access_until from private.cakto_access_periods p
        where p.subscription_id = s.id and p.revoked_at is null and p.access_from <= t and p.access_until > t
      union
      select p.access_until from covered c join private.cakto_access_periods p on p.subscription_id = s.id
        and p.revoked_at is null and p.access_from <= c.until_at and p.access_until > c.until_at
    ) select max(covered.until_at) from covered) end)
  into until_at from private.subscriptions s
  where s.user_id = p_user_id and s.access_state = 'granted'
    and s.last_verified_at <= t and s.access_from <= t and s.access_until > t;

  select greatest(until_at,
    (select g.access_until from private.complimentary_premium g where g.user_id = p_user_id and g.revoked_at is null
      and g.access_from <= t and g.access_until > t),
    (select g.access_until from private.study_streak_rewards g where g.user_id = p_user_id
      and g.access_from <= t and g.access_until > t))
  into until_at;
  return jsonb_build_object('hasPremium', until_at is not null, 'accessUntil', until_at);
end;
$$;

create function public.claim_study_streak_reward(p_user_id uuid)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare reward_until timestamptz;
begin
  if not exists(select 1 from auth.users where id = p_user_id and email_confirmed_at is not null) then
    raise exception 'login_required';
  end if;
  -- Serialize repeated claims for the same account before checking active access.
  perform pg_advisory_xact_lock(hashtextextended('study_streak_reward:' || p_user_id::text, 0));
  select access_until into reward_until from private.study_streak_rewards where user_id = p_user_id;
  if found then return reward_until; end if;
  if coalesce((public.read_study_routine(p_user_id)->>'bestStreak')::integer, 0) < 7 then
    raise exception 'streak_required';
  end if;
  if (private.subscription_access(p_user_id)->>'hasPremium')::boolean then
    raise exception 'premium_active';
  end if;
  insert into private.study_streak_rewards(user_id, access_from)
    values (p_user_id, clock_timestamp()) returning access_until into reward_until;
  return reward_until;
end;
$$;
revoke all on function public.claim_study_streak_reward(uuid) from public, anon, authenticated, service_role;
grant execute on function public.claim_study_streak_reward(uuid) to service_role;
