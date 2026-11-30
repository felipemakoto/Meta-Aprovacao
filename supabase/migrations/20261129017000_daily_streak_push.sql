create table private.study_push_devices (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth_key text not null,
  subscribed_at timestamptz not null default now()
);
create index study_push_devices_user_idx on private.study_push_devices (user_id, subscribed_at desc);
create table private.study_push_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  study_day date not null,
  primary key (user_id, study_day)
);
alter table private.study_push_devices enable row level security;
alter table private.study_push_days enable row level security;
revoke all on private.study_push_devices, private.study_push_days from public, anon, authenticated, service_role;

create function public.study_push_device(p_user_id uuid, p_endpoint text, p_action text, p_p256dh text default null, p_auth_key text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_account_user(p_user_id);
  if p_action = 'enable' then
    perform pg_advisory_xact_lock(hashtextextended('study_push_devices:' || p_user_id::text, 0));
    insert into private.study_push_devices(endpoint, user_id, p256dh, auth_key)
      values (p_endpoint, p_user_id, p_p256dh, p_auth_key)
    on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh,
      auth_key = excluded.auth_key, subscribed_at = now()
      where private.study_push_devices.user_id = p_user_id or
        (private.study_push_devices.p256dh = p_p256dh and private.study_push_devices.auth_key = p_auth_key);
    delete from private.study_push_devices d where d.endpoint in (
      select e.endpoint from private.study_push_devices e where e.user_id = p_user_id
      order by e.subscribed_at desc, e.endpoint offset 5
    );
  elsif p_action = 'disable' then
    delete from private.study_push_devices where endpoint = p_endpoint and user_id = p_user_id;
  elsif p_action is distinct from 'status' then
    raise exception 'invalid_input';
  end if;
  return exists (select 1 from private.study_push_devices where endpoint = p_endpoint and user_id = p_user_id);
end;
$$;

create function public.reserve_study_streak_push()
returns table (user_id uuid, study_day date)
language sql security definer set search_path = '' as $$
  with clock as (
    select (now() at time zone 'America/Sao_Paulo')::date as today,
      to_char(now() at time zone 'America/Sao_Paulo', 'HH24:MI') as local_time
  ), candidates as (
    select u.id, clock.today
    from auth.users u
    cross join clock
    left join private.account_profiles p on p.user_id = u.id
    where clock.local_time >= '18:00' and clock.local_time < '21:00'
      and u.email_confirmed_at is not null
      and exists (select 1 from private.study_push_devices d where d.user_id = u.id)
      and not exists (select 1 from private.study_push_days d where d.user_id = u.id and d.study_day = clock.today)
      and not coalesce(case
        when p.preferences->>'quietStart' < p.preferences->>'quietEnd'
          then clock.local_time >= p.preferences->>'quietStart' and clock.local_time < p.preferences->>'quietEnd'
        when p.preferences->>'quietStart' > p.preferences->>'quietEnd'
          then clock.local_time >= p.preferences->>'quietStart' or clock.local_time < p.preferences->>'quietEnd'
        else false end and p.preferences->>'quietStart' <> '' and p.preferences->>'quietEnd' <> '', false)
      and (
        select max(found.completed_at) < (clock.today::timestamp at time zone 'America/Sao_Paulo')
        from (
          select a.completed_at from private.practice_attempts a where a.user_id = u.id
            and a.completed_at between ((clock.today - 1)::timestamp at time zone 'America/Sao_Paulo') and now()
          union all
          select a.completed_at from private.simulation_attempts a where a.user_id = u.id
            and a.completed_at between ((clock.today - 1)::timestamp at time zone 'America/Sao_Paulo') and now()
          union all
          select r.completed_at from private.quiz_result_owners o join private.guest_quiz_results r on r.attempt_id = o.attempt_id
            where o.user_id = u.id
            and r.completed_at between ((clock.today - 1)::timestamp at time zone 'America/Sao_Paulo') and now()
        ) found
      )
    order by u.id
    limit 12
    for update of u skip locked
  )
  insert into private.study_push_days as delivery (user_id, study_day)
    select id, today from candidates
  on conflict do nothing
  returning delivery.user_id, delivery.study_day;
$$;

create function public.read_study_streak_push_device(p_user_id uuid, p_study_day date)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth_key))
  from private.study_push_devices s
  where s.user_id = p_user_id
    and exists (select 1 from private.study_push_days d where d.user_id = p_user_id and d.study_day = p_study_day)
  order by s.subscribed_at desc, s.endpoint
  limit 1;
$$;

revoke all on function public.study_push_device(uuid, text, text, text, text),
  public.reserve_study_streak_push(), public.read_study_streak_push_device(uuid, date) from public, anon, authenticated, service_role;
grant execute on function public.study_push_device(uuid, text, text, text, text),
  public.reserve_study_streak_push(), public.read_study_streak_push_device(uuid, date) to service_role;
