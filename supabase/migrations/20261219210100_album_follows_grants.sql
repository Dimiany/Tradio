-- Hosted migration roles need membership until the function grants are final.
-- Keep these restrictions on rollback, even if the client is rolled back.
grant album_follower to current_user;
revoke all on function public.album_follows(uuid,text[],bigint,text[],text[]) from public,anon,authenticated;
grant execute on function public.album_follows(uuid,text[],bigint,text[],text[]) to authenticated;
do $$
begin
  if has_function_privilege('anon','public.album_follows(uuid,text[],bigint,text[],text[])','execute')
      or not has_function_privilege('authenticated','public.album_follows(uuid,text[],bigint,text[],text[])','execute') then
    raise exception 'Unexpected album follow privileges';
  end if;
end $$;
revoke album_follower from current_user;
