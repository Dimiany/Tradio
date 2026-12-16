-- The publication contains revision hints only. Quantities remain private.
create table public.inventory_versions (
  user_id uuid primary key references private.profiles on delete cascade,
  revision bigint not null check (revision>0)
);
create table private.sticker_codes (
  edition text not null,
  code text not null,
  primary key (edition,code)
);
insert into private.sticker_codes select 'hoops-demo',n::text from generate_series(1,508) n;
insert into private.sticker_codes select 'special-demo',n from unnest(array['001','1','A1','A2','B1','B2','C1','C2']) n;

create table private.inventory (
  user_id uuid not null references private.profiles on delete cascade,
  edition text not null,
  code text not null,
  quantity integer not null check (quantity>0),
  reserved integer not null default 0 check (reserved>=0 and reserved<quantity),
  primary key(user_id,edition,code),
  foreign key(edition,code) references private.sticker_codes
);
create index inventory_spares on private.inventory(edition,code,user_id) where quantity>reserved+1;
alter table public.inventory_versions enable row level security;
alter table private.inventory enable row level security;
alter table private.sticker_codes enable row level security;
revoke all on public.inventory_versions,private.inventory,private.sticker_codes from public,anon,authenticated;
grant select on public.inventory_versions,private.inventory to authenticated;
create policy own_revision on public.inventory_versions for select to authenticated
  using(user_id=(select auth.uid()) and exists(select from private.profiles where user_id=(select auth.uid())));
create policy own_inventory on private.inventory for select to authenticated
  using(user_id=(select auth.uid()) and exists(select from private.profiles where user_id=(select auth.uid())));

create function public.inventory_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('owner',p.user_id,'revision',coalesce(v.revision,0),
   'library',coalesce((
     select jsonb_object_agg(i.edition,i.stock) from (
       select edition,jsonb_object_agg(code,quantity) stock from private.inventory
       where user_id=p.user_id group by edition
     ) i
   ),'{}'::jsonb))
 from private.profiles p left join public.inventory_versions v using(user_id)
 where p.user_id=(select auth.uid())
$$;

-- Compare and swap. Retrying a committed request can never apply it twice.
-- p_owner guards against a session transition. The authenticated identity owns every row.
create function private.apply_inventory(p_owner uuid,p_revision bigint,p_changes jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare
 actor uuid := auth.uid();
 current_revision bigint;
 item record;
begin
 if actor is null or actor is distinct from p_owner then
   raise exception 'Wrong session' using errcode='42501';
 end if;
 perform 1 from private.profiles where user_id=actor and active for update;
 if not found then raise exception 'Inactive account' using errcode='42501'; end if;
 select revision into current_revision from public.inventory_versions where user_id=actor;
 if p_revision is distinct from coalesce(current_revision,0) then
   raise exception 'Stale inventory' using errcode='PT409';
 end if;
 if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 1000
    or octet_length(p_changes::text)>100000 then raise exception 'Invalid batch'; end if;
 if exists(select from jsonb_array_elements(p_changes) e group by e->>'edition',e->>'code' having count(*)>1)
 then raise exception 'Duplicate code'; end if;

 for item in select e->>'edition' edition,e->>'code' code,e->'quantity' qty,e body from jsonb_array_elements(p_changes) e
 loop
   if jsonb_typeof(item.body->'edition') is distinct from 'string'
      or jsonb_typeof(item.body->'code') is distinct from 'string'
      or jsonb_typeof(item.qty) is distinct from 'number' or item.qty::text !~ '^[0-9]{1,9}$'
      or not exists(select from private.sticker_codes where edition=item.edition and code=item.code)
   then raise exception 'Invalid sticker or quantity'; end if;
   if item.qty='0'::jsonb then
     delete from private.inventory where user_id=actor and edition=item.edition and code=item.code and reserved=0;
     if not found then raise exception 'Missing or reserved copy'; end if;
   else
     insert into private.inventory(user_id,edition,code,quantity) values(actor,item.edition,item.code,item.qty::int)
     on conflict(user_id,edition,code) do update set quantity=excluded.quantity;
   end if;
 end loop;
 insert into public.inventory_versions(user_id,revision) values(actor,p_revision+1)
 on conflict(user_id) do update set revision=excluded.revision;
 return p_revision+1;
end $$;
create function public.commit_inventory(p_owner uuid,p_revision bigint,p_changes jsonb)
returns bigint language sql security invoker set search_path='' as $$
 select private.apply_inventory(p_owner,p_revision,p_changes)
$$;
revoke all on function private.apply_inventory(uuid,bigint,jsonb),public.commit_inventory(uuid,bigint,jsonb),public.inventory_snapshot() from public,anon,authenticated;
grant execute on function private.apply_inventory(uuid,bigint,jsonb),public.commit_inventory(uuid,bigint,jsonb),public.inventory_snapshot() to authenticated;
alter publication supabase_realtime add table public.inventory_versions;