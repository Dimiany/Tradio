-- The basketball album has 427 stickers, not 508 (product owner, 16 December 2026).
-- Codes 428-508 are removed. If any collector already holds, trades or awaits one of
-- them, the migration stops instead of deleting their data.
do $$
begin
  if exists(select from private.inventory where edition='hoops-demo' and code::integer>427)
    or exists(select from private.trade_items where edition='hoops-demo' and code::integer>427)
    or exists(select from private.incoming_claims where edition='hoops-demo' and code::integer>427)
  then raise exception 'hoops-demo codes 428-508 are in use. Move that data before removing them.'; end if;
end $$;
delete from private.sticker_codes where edition='hoops-demo' and code::integer>427;
