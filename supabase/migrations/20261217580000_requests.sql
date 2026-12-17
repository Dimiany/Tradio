-- Owner-approved rollout only. Rollback: disable submissions, export pending
-- cases, remove files via Storage API before removing policies/bucket, then
-- remove RPCs, helper functions, table and grants before dropping the role.
create table private.requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('album','contact','incident')),
  status text not null default 'open' check (status in ('open','approved','rejected','closed')),
  owner uuid references auth.users(id) on delete cascade,
  email text,
  subject text not null check (length(subject) between 1 and 120 and subject ~ '[^[:space:]]'),
  body text not null check (length(body) between 1 and 4000 and body ~ '[^[:space:]]'),
  album_name text,
  sticker_count integer,
  attachment_path text unique,
  created_at timestamptz not null default now(),
  handled_at timestamptz,
  handled_by uuid references auth.users(id) on delete set null,
  check ((owner is not null and email is null) or
    (owner is null and kind='contact' and attachment_path is null and email is not null
     and length(email)<=254 and email ~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$')),
  check (case when kind='album' then album_name is not null and length(album_name) between 1 and 150
    and album_name ~ '[^[:space:]]' and sticker_count is not null and sticker_count between 1 and 100000
    else album_name is null and sticker_count is null end),
  check (attachment_path is null or (split_part(attachment_path,'/',1)=owner::text and
    attachment_path ~ '^[0-9a-f-]{36}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')),
  check ((status='open')=(handled_at is null))
);
create index request_history on private.requests(owner,created_at desc);
create index request_queue on private.requests(status,created_at,id);
alter table private.requests enable row level security;
revoke all on private.requests from public,anon,authenticated;

create role request_agent nologin noinherit nobypassrls;
grant usage on schema private to request_agent;
grant execute on function private.request_uid(),private.require_cockpit_owner(uuid) to request_agent;
grant select(user_id,active) on private.profiles to request_agent;
grant select(user_id,role) on private.admin_roles to request_agent;
create policy request_actor on private.profiles for select to request_agent
  using (user_id=private.request_uid() and active);
create policy request_admin on private.admin_roles for select to request_agent
  using (user_id=private.request_uid());
grant select,insert(owner,email,kind,subject,body,album_name,sticker_count,attachment_path),
  update(status,handled_at,handled_by) on private.requests to request_agent;
-- Anonymous rows are visible to the rate limiter, never returned by my_requests.
create policy request_read on private.requests for select to request_agent using (
  owner=private.request_uid() or owner is null or exists(select from private.admin_roles where role='owner'));
create policy request_add on private.requests for insert to request_agent with check (
  (owner=private.request_uid() and exists(select from private.profiles)) or
  (owner is null and private.request_uid() is null));
create policy request_handle on private.requests for update to request_agent
  using (status='open' and exists(select from private.admin_roles where role='owner'))
  with check (handled_by=private.request_uid() and status<>'open');

create function private.request_actor(p_owner uuid) returns void
language plpgsql stable security invoker set search_path='' as $$
begin
  if p_owner is null or p_owner is distinct from private.request_uid() or
    not exists(select from private.profiles where user_id=p_owner and active) then
    raise exception 'Active account required' using errcode='42501';
  end if;
end $$;
revoke all on function private.request_actor(uuid) from public,anon,authenticated;
grant execute on function private.request_actor(uuid) to request_agent;

create function public.submit_request(p_owner uuid,p_kind text,p_subject text,p_body text,
  p_album_name text default null,p_sticker_count integer default null,p_attachment_path text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid;
begin
  perform private.request_actor(p_owner);
  if length(p_subject)>120 or length(p_body)>4000 or length(p_album_name)>150 or length(p_attachment_path)>73 then
    raise exception 'Request too long' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(58000,pg_catalog.hashtext(p_owner::text));
  if (select count(*) from private.requests where owner=p_owner and created_at>now()-interval '1 hour')>=5 then
    raise exception 'Request limit' using errcode='PT429';
  end if;
  insert into private.requests(owner,kind,subject,body,album_name,sticker_count,attachment_path)
    values(p_owner,p_kind,btrim(p_subject),btrim(p_body),btrim(p_album_name),p_sticker_count,p_attachment_path)
    returning id into v_id;
  return v_id;
end $$;

create function public.submit_contact(p_email text,p_subject text,p_body text)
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
    having count(*)>=20 or count(*) filter(where email=v_email)>=2) then
    raise exception 'Contact limit' using errcode='PT429';
  end if;
  insert into private.requests(kind,email,subject,body)
    values('contact',v_email,btrim(p_subject),btrim(p_body)) returning id into v_id;
  return v_id;
end $$;

create function public.my_requests(p_owner uuid)
returns table(id uuid,kind text,status text,subject text,body text,album_name text,
  sticker_count integer,attachment_path text,created_at timestamptz,handled_at timestamptz)
language plpgsql stable security definer set search_path='' as $$
begin
  perform private.request_actor(p_owner);
  return query select r.id,r.kind,r.status,r.subject,r.body,r.album_name,r.sticker_count,
    r.attachment_path,r.created_at,r.handled_at from private.requests r
    where r.owner=p_owner order by r.created_at desc,r.id limit 100;
end $$;

create function public.admin_requests(p_owner uuid,p_status text default 'open')
returns setof private.requests language plpgsql stable security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  return query select r.* from private.requests r where r.status=p_status
    order by r.created_at,r.id limit 100;
end $$;

create function public.admin_handle_request(p_owner uuid,p_id uuid,p_status text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform private.require_cockpit_owner(p_owner);
  if p_status is null or p_status not in ('approved','rejected','closed') then
    raise exception 'Invalid decision' using errcode='22023';
  end if;
  update private.requests set status=p_status,handled_by=p_owner,handled_at=now()
    where id=p_id and status='open';
  if not found then raise exception 'Request unavailable' using errcode='PT409'; end if;
end $$;

-- Reserve the path with submit_request first, then upload once. Never expose
-- the private table to the Storage API or allow client replacement of evidence.
create function private.request_file(p_path text,p_upload boolean) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from private.profiles where user_id=private.request_uid() and active)
    and exists(select from private.requests r where r.attachment_path=p_path and
      ((r.owner=private.request_uid() and (not p_upload or r.status='open'))
        or (not p_upload and exists(select from private.admin_roles where role='owner'))))
$$;

grant request_agent to current_user;
grant create on schema private,public to request_agent;
alter function private.request_file(text,boolean) owner to request_agent;
alter function public.submit_request(uuid,text,text,text,text,integer,text) owner to request_agent;
alter function public.submit_contact(text,text,text) owner to request_agent;
alter function public.my_requests(uuid) owner to request_agent;
alter function public.admin_requests(uuid,text) owner to request_agent;
alter function public.admin_handle_request(uuid,uuid,text) owner to request_agent;
revoke create on schema private,public from request_agent;
revoke all on function private.request_file(text,boolean),
  public.submit_request(uuid,text,text,text,text,integer,text),public.submit_contact(text,text,text),
  public.my_requests(uuid),public.admin_requests(uuid,text),public.admin_handle_request(uuid,uuid,text)
  from public,anon,authenticated;
grant execute on function private.request_file(text,boolean),
  public.submit_request(uuid,text,text,text,text,integer,text),public.my_requests(uuid),
  public.admin_requests(uuid,text),public.admin_handle_request(uuid,uuid,text) to authenticated;
grant execute on function public.submit_contact(text,text,text) to anon;
revoke request_agent from current_user;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
  values ('request-attachments','request-attachments',false,5242880,
    array['image/jpeg','image/png','image/webp','image/heic','application/pdf']);
create policy request_upload on storage.objects for insert to authenticated
  with check (bucket_id='request-attachments' and owner_id=auth.uid()::text
    and private.request_file(name,true));
create policy request_download on storage.objects for select to authenticated
  using (bucket_id='request-attachments' and private.request_file(name,false));
-- Permit Storage API cleanup before account deletion.
create policy request_remove on storage.objects for delete to authenticated
  using (bucket_id='request-attachments' and owner_id=auth.uid()::text
    and private.request_file(name,false));
