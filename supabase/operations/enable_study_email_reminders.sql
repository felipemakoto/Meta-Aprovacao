-- Execute after deploying the worker and provisioning the two Vault secrets.
-- study_email_job_url must be the production HTTPS URL ending in /api/internal/study-email.
-- study_email_job_secret must match STUDY_EMAIL_JOB_SECRET on the worker.
do $$
begin
  if not exists (select 1 from vault.decrypted_secrets where name = 'study_email_job_url'
    and decrypted_secret ~ '^https://[A-Za-z0-9.-]+/api/internal/study-email$')
    or not exists (select 1 from vault.decrypted_secrets where name = 'study_email_job_secret'
      and length(decrypted_secret) >= 32) then
    raise exception 'study_email_scheduler_unconfigured';
  end if;
end;
$$;

select cron.schedule('meta-study-email-reminders', '*/2 * * * *', $job$
  select net.http_post(
    url := destination.decrypted_secret,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || credential.decrypted_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from vault.decrypted_secrets destination
  cross join vault.decrypted_secrets credential
  where destination.name = 'study_email_job_url'
    and destination.decrypted_secret ~ '^https://[A-Za-z0-9.-]+/api/internal/study-email$'
    and credential.name = 'study_email_job_secret' and length(credential.decrypted_secret) >= 32
    and to_char(now() at time zone 'America/Sao_Paulo', 'HH24') in ('18', '19', '20');
$job$);
