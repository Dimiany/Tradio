select has_function_privilege('album_follower','private.request_actor(uuid)','execute') and has_function_privilege('album_follower','private.request_uid()','execute') as identity_ok,
has_table_privilege('album_follower','private.album_follows','insert') and has_column_privilege('album_follower','private.album_follows','revision','update') as write_ok,
has_column_privilege('album_follower','private.albums','id','select') and has_column_privilege('album_follower','private.profiles','active','select') as read_ok,
not pg_has_role('anon','album_follower','MEMBER') and not pg_has_role('authenticated','album_follower','MEMBER') as no_membership;
