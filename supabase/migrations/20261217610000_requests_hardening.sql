-- Keep two messages per normalized email per rolling hour. Raising the shared
-- ceiling from 20 to 200 lets other visitors through during small bursts.
-- Addresses are unverified. A sender rotating addresses can still exhaust
-- the shared budget, but it bounds abuse without trusting forwarding headers.
-- Keep the existing transaction lock so concurrent callers share both limits.
--
-- Rollback: restore submit_contact from 20261217580000 under the same owner.
-- Restore request_upload only after Storage API cleanup exists for erasure.
-- Existing clients without attachments keep the same RPC signatures and grants.

-- Temporarily allow the migration role to replace the request_agent function.
grant request_agent to current_user;
create or replace function public.submit_contact(p_email text,p_subject text,p_body text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid; v_email text;
begin
  if private.request_uid() is not null then
    raise exception 'Use submit_request' using errcode='42501';
  end if;
  if length(p_email)>254 or length(p_subject)>120 or length(p_body)>2000 then
    raise exception 'Contact too long' using errcode='22023';
  end if;
  v_email:=lower(btrim(p_email));
  -- Never rely on a caller-supplied forwarding header. Also cap rotating addresses.
  perform pg_catalog.pg_advisory_xact_lock(58001,0);
  if exists(select from private.requests where owner is null and created_at>now()-interval '1 hour'
    having count(*)>=200 or count(*) filter(where email=v_email)>=2) then
    raise exception 'Contact limit' using errcode='PT429';
  end if;
  insert into private.requests(kind,email,subject,body)
    values('contact',v_email,btrim(p_subject),btrim(p_body)) returning id into v_id;
  return v_id;
end $$;

revoke request_agent from current_user;

-- Dropping the bucket's sole INSERT policy denies even reserved paths.
-- Deleting Storage metadata in SQL would leave the underlying files behind.
-- Preserve the existing read and delete policies for any legacy objects.
drop policy request_upload on storage.objects;
