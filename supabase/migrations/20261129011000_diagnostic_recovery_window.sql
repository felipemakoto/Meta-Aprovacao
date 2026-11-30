-- Keep the answer deadline separate from the completed-result recovery window.
create or replace function public.claim_quiz_result(p_token_hash text, p_user_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare a public.guest_quiz_attempts%rowtype; owner_id uuid;
begin
  if p_user_id is null or not exists(select 1 from auth.users where id=p_user_id and email_confirmed_at is not null)
    or p_token_hash is null or p_token_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'attempt_unavailable';
  end if;
  select * into a from public.guest_quiz_attempts where token_hash=p_token_hash for update;
  if not found then raise exception 'attempt_unavailable'; end if;
  select user_id into owner_id from private.quiz_result_owners where attempt_id=a.id;
  if owner_id is not null then
    if owner_id=p_user_id then return a.id; end if;
    raise exception 'attempt_unavailable';
  end if;
  if a.completed_at is null or a.completed_at + interval '7 days' <= clock_timestamp()
    or not exists(select 1 from private.guest_quiz_results where attempt_id=a.id) then
    raise exception 'attempt_unavailable';
  end if;
  insert into private.quiz_result_owners(attempt_id,user_id) values(a.id,p_user_id);
  -- Encerra o acesso anônimo. A leitura autenticada não depende deste prazo.
  update public.guest_quiz_attempts set expires_at=clock_timestamp() where id=a.id;
  return a.id;
end;
$$;

create or replace function public.read_guest_quiz_result(p_token_hash text)
returns jsonb language sql volatile security definer set search_path = ''
as $$
  select r.feedback from private.guest_quiz_results r
  join public.guest_quiz_attempts a on a.id = r.attempt_id
  where a.token_hash = p_token_hash and a.completed_at is not null
    and a.completed_at + interval '7 days' > clock_timestamp()
    and not exists (select 1 from private.quiz_result_owners o where o.attempt_id = a.id);
$$;
