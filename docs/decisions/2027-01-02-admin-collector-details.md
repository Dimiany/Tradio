# Email and album counts in the collector directory

2 January 2027. The owner asked for account emails and more data in the cockpit, after a total of 168 extras looked wrong: it was 165 in one album and 3 in another.

`admin_collector` returns one collector at a time: account email, whether it is confirmed, trade counts and stock per album. This replaces the earlier rule that the directory returns no email ([decision](2026-12-22-owner-collector-directory.md)).

## Trade-offs

- The owner can now link a username to a person. Emails are not in the list, so one request never returns them all.
- A stolen owner session can read emails until it expires. There is still no log of reads.
- `private.account_contact` runs as the migration owner, because Supabase Auth grants its tables to no role of ours. It returns two columns of one account, and only `cockpit_reader` may call it.
- The privacy notice says so in Greek and English, and goes live first.

## Rollback

Revoke execute on `admin_collector(uuid,text)` from `authenticated`, restore the admin client, then follow the migration header.
