# Every collector takes part in trade suggestions

**Decision (owner).** Suggestions are no longer opt-in per album. "Within 15 km" only filters what a collector sees.

**Why.** New collectors did not find the button, so suggestions looked empty. Collector search already listed everyone.

**Trade-offs.**

- No new data is shown: username, area and stickers were already visible to signed-in collectors in search and on cards. The area itself stays optional, with consent.
- Old stock no longer lapses after 30 days, so a suggestion can be out of date. The proposal still checks the stock.
- There is no switch to stay out. A collector can block others, remove stickers or list only what is missing.
- `collector_matches`, `save_match_settings` and `match_settings` remain for installed clients. Remove them when no client calls them.

**Rollback.** Restore the previous client, then follow the header of `20261226100000_trade_suggestions.sql`.
