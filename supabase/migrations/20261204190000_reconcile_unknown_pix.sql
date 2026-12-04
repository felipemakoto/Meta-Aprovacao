create or replace function public.claim_direct_refresh(p_user_id uuid,p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update private.direct_checkout_attempts set checked_at=clock_timestamp()
 where user_id=p_user_id and id=p_id
   and ((order_id is not null and state in ('awaiting','paid')) or (state='unknown' and method='pix'))
   and (checked_at is null or checked_at<clock_timestamp()-interval '30 seconds');
 return found;
end$$;

create or replace function public.refresh_direct_checkout(p_user_id uuid,p_id uuid,p_order uuid,p_state text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_order is null or p_state is null or p_state not in ('paid','failed') then raise exception 'invalid_input';end if;
 update private.direct_checkout_attempts
 set state=p_state,order_id=p_order,payload=null,qr_code=null,updated_at=clock_timestamp()
 where user_id=p_user_id and id=p_id
   and ((order_id=p_order and state in ('awaiting','paid'))
        or (state='unknown' and method='pix' and (order_id is null or order_id=p_order)));
end$$;
