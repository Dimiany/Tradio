-- Additive. Rollback: disable the pilot, revoke execute on the RPC, and keep
-- the printed catalogue metadata for existing consumers.
alter table private.sticker_codes add column printed_code text;

-- Generated from the Euroleague catalogue using src/catalogue.ts displayCode.
-- Compare against that same public catalogue in tests/policies.test.ts.
do $$
declare updated integer;
begin
  update private.sticker_codes c set printed_code = labels.printed
  from (values
    ('469','S233'), ('470','S234'), ('471','S235'), ('472','S236'), ('473','S237'),
    ('474','S238'), ('475','S239'), ('476','S240'), ('477','S241'), ('478','S242'),
    ('479','S243'), ('480','S244'), ('481','S245'), ('482','S246'), ('483','S247'),
    ('484','S248'), ('485','S249'), ('486','S250'), ('487','S251'), ('488','S252'),
    ('489','SR233'), ('490','SR234'), ('491','SR235'), ('492','SR236'), ('493','SR237'),
    ('494','SR238'), ('495','SR239'), ('496','SR240'), ('497','SR241'), ('498','SR242'),
    ('499','SR243'), ('500','SR244'), ('501','SR245'), ('502','SR246'), ('503','SR247'),
    ('504','SR248'), ('505','SR249'), ('506','SR250'), ('507','SR251'), ('508','SR252')
  ) as labels(code, printed)
  where c.edition = 'euroleague-2026-27' and c.section = 'extra' and c.code = labels.code;
  get diagnostics updated = row_count;
  if updated <> 40 then
    raise exception 'Unexpected Euroleague Extra catalogue';
  end if;
end $$;

create unique index sticker_codes_printed
  on private.sticker_codes (edition, upper(coalesce(printed_code, code)));

create role collector_agent_reader nologin noinherit nobypassrls;
grant usage on schema private to collector_agent_reader;
grant execute on function private.request_uid(), private.request_actor(uuid) to collector_agent_reader;
grant select(user_id, active) on private.profiles to collector_agent_reader;
grant select(user_id, editions) on private.album_follows to collector_agent_reader;
grant select(id, title_el, title_en, status) on private.albums to collector_agent_reader;
grant select(edition, code, printed_code, position) on private.sticker_codes to collector_agent_reader;

create policy collector_agent_profile on private.profiles for select to collector_agent_reader
  using (user_id = private.request_uid() and active);
create policy collector_agent_shelf on private.album_follows for select to collector_agent_reader
  using (user_id = private.request_uid());
create policy collector_agent_album on private.albums for select to collector_agent_reader
  using (status = 'live');
create policy collector_agent_code on private.sticker_codes for select to collector_agent_reader
  using (exists(select from private.albums where id = sticker_codes.edition));

create function public.collector_agent_catalogue(p_owner uuid, p_album text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_albums jsonb;
  v_album jsonb;
begin
  perform private.request_actor(p_owner);
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'en', a.title_en, 'el', a.title_el)
    order by a.id), '[]'::jsonb) into v_albums
  from private.albums a join private.album_follows s on a.id = any(s.editions)
  where s.user_id = p_owner;
  if p_album is not null then
    select jsonb_build_object('id', a.id, 'en', a.title_en, 'el', a.title_el,
      'codes', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'printed', c.printed_code)
      order by c.position, c.code collate "C") from private.sticker_codes c
      where c.edition = a.id), '[]'::jsonb))
    into v_album from private.albums a where a.id = p_album;
    if not found then
      raise exception 'Album unavailable' using errcode = 'PT404';
    end if;
  end if;
  return jsonb_build_object('albums', v_albums, 'album', v_album);
end $$;
grant collector_agent_reader to current_user;
grant create on schema public to collector_agent_reader;
alter function public.collector_agent_catalogue(uuid,text) owner to collector_agent_reader;
revoke create on schema public from collector_agent_reader;
revoke all on function public.collector_agent_catalogue(uuid,text) from public, anon, authenticated;
grant execute on function public.collector_agent_catalogue(uuid,text) to authenticated;
revoke collector_agent_reader from current_user;
