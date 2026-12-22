# Notification email and sticker watch

Decided by the owner on 18 December (email policy) and 22 December 2026 (sticker watch, email default). Replaces the per-event email plan of draft [#91](https://github.com/Dimiany/Tradio/pull/91).

## Decision

**Email**

- Account email (codes, password reset) is always sent, as today.
- Notification email is **on by default** for every account, with an easy way out: a switch in Settings and a one-click unsubscribe link (with `List-Unsubscribe` headers) in every message. Confirm with counsel under [M-01](../../BACKLOG.md) before it goes live.
- Default channel: **one weekly digest**.
- Single exception: **"you have a new trade proposal"**, at most **one email a day** per collector, because a proposal expires after 24 hours.
- Everything else (accepted, completed, expired, chat, friends) stays in the in-app bell, in Web Push where enabled, and in the weekly digest.
- Digests never copy message text.
- One notifications table feeds the bell, push and email.

**Sticker watch ("Notify me")**

- A collector marks **individual stickers they still need** ("Notify me"), up to a cap per album. There is no "all my missing" switch.
- An alert fires when a collector **in the same country** has a free spare of a watched code. A spare already reserved for a trade does not count. Blocks apply both ways, and the alert respects the same visibility rules as collector search.
- Alerts go to the **bell and Web Push**. When a collector first watches a sticker without push on this device, the app asks them to enable push. Without push, watch alerts appear in the **weekly digest** instead. They are never sent as an immediate email.

## Trade-offs

- A per-sticker list keeps alerts rare and useful. Watching everything would flood a new collector. Fewer people will set it up.
- Country scope finds more spares than the city bands used by "Match in my area", but some trades will need a longer trip or a meetup.
- Default-on email reaches far more collectors than opt-in. It relies on the service-message basis and an easy opt-out, which counsel must confirm.
- Push-only immediacy avoids email fatigue. Collectors on iOS must install the Home Screen app to receive push.

## Rollback

- Turn email off by unscheduling its jobs or removing the Edge secret. No client change is needed.
- Turn watch alerts off by unscheduling the matching job. Watches stay stored, and the Settings list keeps working.
- To remove the feature, follow the migration headers.
