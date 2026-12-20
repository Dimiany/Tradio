-- Roll back the two RPCs first. Retain the private table until cases are resolved.
-- No Storage objects or filenames. Erasure follows requests -> auth.users.
create table private.support_files (
 request_id uuid primary key references private.requests(id) on delete cascade,
 content bytea not null check (octet_length(content) between 12 and 5242880)
);
alter table private.support_files enable row level security;
revoke all on private.support_files from public,anon,authenticated;
grant select,insert on private.support_files to request_agent;
create policy support_read on private.support_files for select to request_agent
 using (exists(select from private.requests r where r.id=request_id and r.owner is not null));
create policy support_add on private.support_files for insert to request_agent
 with check (exists(select from private.requests r where r.id=request_id and r.owner=private.request_uid()));

create function public.submit_support_file(p_owner uuid,p_subject text,p_body text,p_key uuid,p_file text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 payload bytea;
 result uuid;
 path text:=p_owner::text||'/'||p_key::text;
begin
 perform private.request_actor(p_owner);
 if p_key is null or p_file is null or octet_length(p_file)>6990508 then
   raise exception 'Invalid attachment' using errcode='22023';
 end if;
 payload:=decode(p_file,'base64');
 if octet_length(payload) not between 12 and 5242880 or not (
    substring(payload from 1 for 8)=decode('89504e470d0a1a0a','hex') or
    substring(payload from 1 for 3)=decode('ffd8ff','hex') or
    substring(payload from 1 for 5)=decode('255044462d','hex')
 ) then raise exception 'Invalid attachment' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(58000,pg_catalog.hashtext(p_owner::text));
 select r.id into result from private.requests r join private.support_files f on f.request_id=r.id
 where r.owner=p_owner and r.attachment_path=path and r.subject=btrim(p_subject)
 and r.body=btrim(p_body) and f.content=payload;
 if found then return result; end if;
 result:=public.submit_request(p_owner,'incident',p_subject,p_body,null,null,path);
 insert into private.support_files(request_id,content) values(result,payload);
 return result;
end $$;

create function public.admin_support_file(p_owner uuid,p_id uuid)
returns text language plpgsql stable security definer set search_path='' as $$
begin
 perform private.require_cockpit_owner(p_owner);
 return (select encode(content,'base64') from private.support_files where request_id=p_id);
end $$;

grant request_agent to current_user;
grant create on schema public to request_agent;
alter function public.submit_support_file(uuid,text,text,uuid,text) owner to request_agent;
alter function public.admin_support_file(uuid,uuid) owner to request_agent;
revoke create on schema public from request_agent;
revoke all on function public.submit_support_file(uuid,text,text,uuid,text),
 public.admin_support_file(uuid,uuid) from public,anon,authenticated;
grant execute on function public.submit_support_file(uuid,text,text,uuid,text),
 public.admin_support_file(uuid,uuid) to authenticated;
revoke request_agent from current_user;
