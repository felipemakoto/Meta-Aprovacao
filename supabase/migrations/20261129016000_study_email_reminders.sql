create table private.study_email_reminders (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null,
  updated_at timestamptz not null default now()
);
create table private.study_email_deliveries (
  user_id uuid not null references private.study_email_reminders(user_id) on delete cascade,
  day smallint not null check (day in (1, 3, 7)),
  lease_id uuid not null,
  leased_at timestamptz not null,
  attempts smallint not null check (attempts between 1 and 3),
  finished_at timestamptz,
  sent boolean,
  primary key (user_id, day),
  check ((finished_at is null) = (sent is null))
);
alter table private.study_email_reminders enable row level security;
alter table private.study_email_deliveries enable row level security;
revoke all on private.study_email_reminders, private.study_email_deliveries from public, anon, authenticated, service_role;

create function public.read_study_email_reminder(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'enabled', coalesce((select enabled from private.study_email_reminders where user_id = p_user_id), false),
    'eligible', coalesce((
      select (now() at time zone 'America/Sao_Paulo') <
        (min(o.saved_at) at time zone 'America/Sao_Paulo')::date + interval '7 days 21 hours'
      from private.quiz_result_owners o where o.user_id = p_user_id
    ), false)
  );
$$;

create function public.set_study_email_reminder(p_user_id uuid, p_enabled boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_account_user(p_user_id);
  if p_enabled and not coalesce((public.read_study_email_reminder(p_user_id)->>'eligible')::boolean, false) then
    raise exception 'reminder_window_closed';
  end if;
  insert into private.study_email_reminders(user_id, enabled) values (p_user_id, p_enabled)
    on conflict (user_id) do update set enabled = excluded.enabled, updated_at = now()
    where private.study_email_reminders.enabled is distinct from excluded.enabled;
end;
$$;

create function public.reserve_study_email_reminders()
returns table (user_id uuid, day smallint, lease_id uuid)
language sql security definer set search_path = '' as $$
  with clock as (
    select (now() at time zone 'America/Sao_Paulo')::date as today,
      to_char(now() at time zone 'America/Sao_Paulo', 'HH24:MI') as local_time
  ), candidates as (
    select settings.user_id, (clock.today - first_test.day)::smallint as day
    from private.study_email_reminders settings
    join auth.users u on u.id = settings.user_id and u.email_confirmed_at is not null and u.email is not null
    cross join clock
    cross join lateral (
      select (min(o.saved_at) at time zone 'America/Sao_Paulo')::date as day
      from private.quiz_result_owners o where o.user_id = settings.user_id
    ) first_test
    left join private.account_profiles p on p.user_id = settings.user_id
    left join private.study_email_deliveries d on d.user_id = settings.user_id and d.day = clock.today - first_test.day
    where settings.enabled and clock.today - first_test.day in (1, 3, 7)
      and clock.local_time >= '18:00' and clock.local_time < '21:00'
      and not coalesce(case
        when p.preferences->>'quietStart' < p.preferences->>'quietEnd'
          then clock.local_time >= p.preferences->>'quietStart' and clock.local_time < p.preferences->>'quietEnd'
        when p.preferences->>'quietStart' > p.preferences->>'quietEnd'
          then clock.local_time >= p.preferences->>'quietStart' or clock.local_time < p.preferences->>'quietEnd'
        else false end and p.preferences->>'quietStart' <> '' and p.preferences->>'quietEnd' <> '', false)
      and (d.user_id is null or (d.finished_at is null and d.attempts < 3 and d.leased_at <= now() - interval '4 minutes'))
      and not exists (select 1 from private.practice_attempts a where a.user_id = settings.user_id
        and a.completed_at >= (clock.today::timestamp at time zone 'America/Sao_Paulo') and a.completed_at <= now())
      and not exists (select 1 from private.simulation_attempts a where a.user_id = settings.user_id
        and a.completed_at >= (clock.today::timestamp at time zone 'America/Sao_Paulo') and a.completed_at <= now())
      and not exists (select 1 from private.quiz_result_owners o where o.user_id = settings.user_id
        and o.saved_at >= (clock.today::timestamp at time zone 'America/Sao_Paulo') and o.saved_at <= now())
    order by settings.user_id
    limit 6
    for update of settings skip locked
  )
  insert into private.study_email_deliveries as delivery (user_id, day, lease_id, leased_at, attempts)
    select candidates.user_id, candidates.day, gen_random_uuid(), now(), 1 from candidates
  on conflict (user_id, day) do update set
    lease_id = excluded.lease_id, leased_at = excluded.leased_at, attempts = delivery.attempts + 1
    where delivery.finished_at is null and delivery.attempts < 3 and delivery.leased_at <= now() - interval '4 minutes'
  returning delivery.user_id, delivery.day, delivery.lease_id;
$$;

-- Recheck the opt-in immediately before sending. Keep recipient addresses out of the queue.
create function public.read_study_email_recipient(p_user_id uuid, p_day smallint, p_lease_id uuid)
returns text language sql stable security definer set search_path = '' as $$
  select u.email::text
  from private.study_email_deliveries d
  join private.study_email_reminders s using (user_id)
  join auth.users u on u.id = d.user_id and u.email_confirmed_at is not null
  where d.user_id = p_user_id and d.day = p_day and d.lease_id = p_lease_id and d.finished_at is null
    and d.leased_at > now() - interval '4 minutes' and s.enabled
    and d.leased_at >= s.updated_at;
$$;

create function public.finish_study_email_reminder(p_user_id uuid, p_day smallint, p_lease_id uuid, p_sent boolean)
returns void language sql security definer set search_path = '' as $$
  update private.study_email_deliveries
  set finished_at = now(), sent = p_sent
  where user_id = p_user_id and day = p_day and lease_id = p_lease_id and finished_at is null;
$$;

revoke all on function public.read_study_email_reminder(uuid), public.set_study_email_reminder(uuid, boolean),
  public.reserve_study_email_reminders(), public.read_study_email_recipient(uuid, smallint, uuid),
  public.finish_study_email_reminder(uuid, smallint, uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.read_study_email_reminder(uuid), public.set_study_email_reminder(uuid, boolean),
  public.reserve_study_email_reminders(), public.read_study_email_recipient(uuid, smallint, uuid),
  public.finish_study_email_reminder(uuid, smallint, uuid, boolean) to service_role;
