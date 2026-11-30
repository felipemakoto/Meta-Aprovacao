-- Read completed activity for the dashboard without exposing individual answers.
create function public.read_study_routine(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  with calendar as (
    select (now() at time zone 'America/Sao_Paulo')::date as today
  ), practices as (
    select completed_at
    from private.practice_attempts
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
  ), ranked as (
    select day, row_number() over (order by day desc)::integer as position from days
  )
  select jsonb_build_object(
    'answeredToday', (select count(*) from practices where completed_at >= (today::timestamp at time zone 'America/Sao_Paulo')),
    'streak', (select count(*) from ranked
      where day = (case when exists (select 1 from days where day = today) then today else today - 1 end) - (position - 1))
  )
  from calendar
  where exists (select 1 from auth.users where id = p_user_id and email_confirmed_at is not null);
$$;
revoke all on function public.read_study_routine(uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_study_routine(uuid) to service_role;
