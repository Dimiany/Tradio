# Owner resolves reports from the admin site

**Decision.** The admin overview lists open reports and resolves them through `admin_resolve_report`. An open report stops both collectors from deleting their account, so it must be possible to close one without the SQL console.

**Trade-offs.**

- The admin site now writes. As with reads, Postgres checks the owner role on each call, but an owner token could call the function outside Cloudflare Access.
- Only the outcome and time are stored, not who decided: there is one owner. Add a decider before granting a second role.
- The reporter is not told the outcome. A cancelled or completed trade notifies both sides as usual.

**Rollback.** Deploy the previous admin client, then follow the header of `20261225100000_moderation.sql`. Reports already resolved stay resolved.
