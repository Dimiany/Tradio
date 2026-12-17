-- Read only. Both rows must show zero in every count before retirement.
with demo(edition) as (values ('hoops-demo'), ('special-demo')),
parties as (
  select edition, proposer as collector from private.trades
  union select edition, recipient from private.trades
  union select edition, giver from private.trade_items
)
select d.edition,
  (select count(distinct user_id) from private.inventory where edition=d.edition and quantity>0) as holders,
  (select count(*) from parties where edition=d.edition) as traders,
  (select count(distinct user_id) from private.match_settings where edition=d.edition) as enrolled,
  (select count(distinct user_id) from private.inventory where edition=d.edition and reserved>0) as reserved,
  (select count(distinct receiver) from private.incoming_claims where edition=d.edition) as awaiting
from demo d order by d.edition;
