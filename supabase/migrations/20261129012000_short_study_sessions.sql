alter table private.study_sessions drop constraint study_sessions_minutes_check,
  add constraint study_sessions_minutes_check check (minutes between 5 and 360);

create or replace function public.premium_study_profile(p_user_id uuid,p_config jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
 perform private.require_study_premium(p_user_id);
 if p_config is null or jsonb_typeof(p_config)<>'object' or exists(select 1 from jsonb_each(p_config) x where x.value='null'::jsonb) or not p_config ?& array['institution','examDate','weekdays','minutes','startTime','dailyGoal','weeklyGoal','reminder'] or (select count(*) from jsonb_object_keys(p_config))<>8
 or not exists(select 1 from private.study_institutions where id=p_config->>'institution')
 or (p_config->>'examDate')::date not between (statement_timestamp() at time zone 'America/Sao_Paulo')::date and (statement_timestamp() at time zone 'America/Sao_Paulo')::date+730
 or jsonb_typeof(p_config->'weekdays')<>'array' or jsonb_array_length(p_config->'weekdays') not between 1 and 7
 or exists(select 1 from jsonb_array_elements(p_config->'weekdays') x where jsonb_typeof(x)<>'number' or x::text !~ '^[0-6]$')
 or (select count(distinct x) from jsonb_array_elements(p_config->'weekdays') x)<>jsonb_array_length(p_config->'weekdays')
 or (p_config->>'minutes')::int not between 5 and 240 or p_config->>'startTime' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
 or (p_config->>'dailyGoal')::int not between 1 and 100 or (p_config->>'weeklyGoal')::int not between 1 and 700
 or (p_config->>'reminder')::int not in(0,5,15,30,60) then raise exception 'invalid_input';end if;
 insert into private.study_profiles(user_id,config) values(p_user_id,p_config)
 on conflict(user_id) do update set config=excluded.config,updated_at=clock_timestamp(),plan_fingerprint=null;
end$$;

create or replace function public.premium_study_session(p_user_id uuid,p_id uuid,p_request_id uuid,p_session jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 perform private.require_study_premium(p_user_id);
 if p_request_id is null or p_session is null or jsonb_typeof(p_session)<>'object' or exists(select 1 from jsonb_each(p_session) x where x.value='null'::jsonb) or not p_session ?& array['title','date','time','minutes','subject','topic','kind','goal','reminder','completed','archived']
 or (select count(*) from jsonb_object_keys(p_session))<>11 or char_length(p_session->>'title') not between 1 and 120
 or (p_session->>'date')::date not between (statement_timestamp() at time zone 'America/Sao_Paulo')::date-90 and (statement_timestamp() at time zone 'America/Sao_Paulo')::date+730
 or p_session->>'time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or (p_session->>'minutes')::int not between 5 and 360
 or p_session->>'subject' not in('matematica','portugues','ciencias','historia','geografia','') or char_length(p_session->>'topic')>160
 or p_session->>'kind' not in('practice','review','flashcards','simulation','personal') or (p_session->>'goal')::int not between 1 and 100
 or (p_session->>'reminder')::int not in(0,5,15,30,60) or jsonb_typeof(p_session->'completed')<>'boolean' or jsonb_typeof(p_session->'archived')<>'boolean' then raise exception 'invalid_input';end if;
 perform pg_advisory_xact_lock(hashtextextended('study-session:'||p_user_id::text,0));
 if p_id is not null then
  update private.study_sessions set title=p_session->>'title',study_date=(p_session->>'date')::date,start_time=(p_session->>'time')::time,
  minutes=(p_session->>'minutes')::int,subject=nullif(p_session->>'subject',''),topic=p_session->>'topic',kind=p_session->>'kind',goal=(p_session->>'goal')::int,
  reminder_minutes=(p_session->>'reminder')::int,completed_at=case when (p_session->>'completed')::boolean then coalesce(completed_at,clock_timestamp()) else null end,
  archived=(p_session->>'archived')::boolean,source='manual',updated_at=clock_timestamp() where id=p_id and user_id=p_user_id returning id into target;
  if not found then raise exception 'activity_unavailable';end if;
 else
  select id into target from private.study_sessions where user_id=p_user_id and request_id=p_request_id;
  if found then return target;end if;
  if (select count(*) from private.study_sessions where user_id=p_user_id and not archived and study_date>=(statement_timestamp() at time zone 'America/Sao_Paulo')::date)>1000 then raise exception 'activity_limit';end if;
  insert into private.study_sessions(user_id,title,study_date,start_time,minutes,subject,topic,kind,goal,reminder_minutes,source,request_id)
  values(p_user_id,p_session->>'title',(p_session->>'date')::date,(p_session->>'time')::time,(p_session->>'minutes')::int,nullif(p_session->>'subject',''),p_session->>'topic',p_session->>'kind',(p_session->>'goal')::int,(p_session->>'reminder')::int,'manual',p_request_id) returning id into target;
 end if;
 return target;
end$$;
