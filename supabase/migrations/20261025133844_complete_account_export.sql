-- Preserve existing exports and include only the owner's registered PDF links.
create or replace function public.export_account_data(p_user_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb:='{}';t text;cols text;rows jsonb;total bigint;
begin
 perform private.require_account_user(p_user_id);
 perform public.reserve_account_update(p_user_id);
 foreach t in array array['account_profiles','practice_attempts','simulation_attempts','study_profiles','study_sessions','study_repetition','study_repetition_log','subscriptions','quiz_result_owners','study_documents'] loop
  execute format('select count(*) from private.%I where user_id=$1',t) into total using p_user_id;
  cols:=case t
   when 'account_profiles' then 'nickname,reduce_motion,avatar_version,theme,preferences'
   when 'practice_attempts' then 'id,question_id,created_at,expires_at,answer,completed_at'
   when 'simulation_attempts' then 'id,simulation_id,title,started_at,expires_at,answers,completed_at,feedback->''score'' as score,feedback->''total'' as total'
   when 'study_profiles' then 'config,updated_at'
   when 'study_sessions' then 'id,title,study_date,start_time,minutes,subject,topic,kind,goal,reminder_minutes,completed_at,archived,source,updated_at'
   when 'study_repetition' then 'question_id,mode,interval_days,ease,repetitions,due_at,reviewed_at'
   when 'study_repetition_log' then 'id,question_id,mode,rating,reviewed_at,due_at'
   when 'subscriptions' then 'provider,external_subscription_id,external_product_id,external_plan_id,provider_status,access_state,access_from,access_until,last_verified_order_id,last_verified_at'
   when 'quiz_result_owners' then 'attempt_id,saved_at'
   when 'study_documents' then 'id,institution,year,selection,exam_url,answer_url,source_url,verified_on'
  end;
  execute format('select coalesce(jsonb_agg(to_jsonb(s)),''[]'') from (select %s from private.%I where user_id=$1 limit 5000) s',cols,t) into rows using p_user_id;
  result:=result||jsonb_build_object(t,jsonb_build_object('total',total,'records',rows,'truncated',total>5000));
 end loop;
 if octet_length(result::text)>8388608 then raise exception 'export_limit_requires_support';end if;
 return result;
end$$;

revoke all on function public.export_account_data(uuid) from public,anon,authenticated,service_role;
grant execute on function public.export_account_data(uuid) to service_role;
