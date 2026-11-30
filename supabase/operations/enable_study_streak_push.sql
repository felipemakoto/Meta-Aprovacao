-- The job URL and worker secret must already exist in Supabase Vault.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'study_push_job_url'
    and decrypted_secret ~ '^https://[A-Za-z0-9.-]+/api/internal/study-push$')
    or not exists (select 1 from vault.decrypted_secrets where name = 'study_push_job_secret'
      and length(decrypted_secret) >= 32) then
    raise exception 'study_push_scheduler_unconfigured';
  end if;
end;
$$;

select cron.schedule('meta-study-streak-push', '*/2 * * * *', $job$
  select net.http_post(
    url := destination.decrypted_secret,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || credential.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 25000
  )
  from vault.decrypted_secrets destination
  cross join vault.decrypted_secrets credential
  where destination.name = 'study_push_job_url'
    and destination.decrypted_secret ~ '^https://[A-Za-z0-9.-]+/api/internal/study-push$'
    and credential.name = 'study_push_job_secret' and length(credential.decrypted_secret) >= 32
    and to_char(now() at time zone 'America/Sao_Paulo', 'HH24') in ('18', '19', '20');
$job$);
