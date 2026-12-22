-- Additive. Rollback: disable the pilot, revoke execute on the RPC, and keep
-- the printed catalogue metadata for existing consumers.
alter table private.sticker_codes add column printed_code text;

-- Catalogue metadata for the two Extra variants. Internal inventory codes
-- remain stable. New variants must provide their printed code here.
update private.sticker_codes
set printed_code = case when position <= 488 then 'S' || (position - 236)::text
                        else 'SR' || (position - 256)::text end
where edition = 'euroleague-2026-27' and section = 'extra'
  and position between 469 and 508;

create unique index sticker_codes_printed
  on private.sticker_codes (edition, printed_code) where printed_code is not null;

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
  using (exists(select from private.albums where id = edition));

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
