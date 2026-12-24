# Tradio pilot check · 20 December 2026

## What was checked locally

The PGlite suites run the migrations with synthetic accounts and simulated Auth. They cover search, proposals, chat, blocks, friend requests, notifications, cancellation and handover. They do not prove email or push delivery, two devices working at the same time, or Realtime delivery after a dropped connection.

- New case in `tests/trades.test.ts`: Ana offers "001" for "1", gives the duplicate away outside the app, corrects her count to one, and Bea then tries to accept. Acceptance fails without a new reservation, and "001" is no longer shown as available from Ana.
- In Chromium, with a simulated failed receipt and reload, closing the bell panel used to reset unread notifications to zero and leave an unhandled error. With the fix one unread notification remains, and the next refresh agrees with the server.
- In the web problem report, text and attachment are kept after a failed send. A retry with the same content and key returns the same request. `tests/requests.test.ts` checks a third account, permissions, size, file signature and account erasure.

An extra check ran in Chromium against a local bridge to PGlite instead of Supabase HTTP, with a synthetic identity and stubbed icons, in Greek and English at 320, 390 and 1280 px. It covered:

- opening the form from the footer with Enter;
- rejecting invalid content;
- a long file name;
- losing the first response after the save, then retrying.

In all six runs the history showed the attachment, the database held one request, and the page had no horizontal overflow.

## Proposal for stale duplicates

1. **Show the real stock in the listing.** For example: "You have 4 · You keep 1 · Reserved 2 · Available 1". Next to the available count, offer "I gave it away elsewhere", with an undo that rechecks today's quantity and reservations. A duplicates-only listing shows exactly what the collector entered.
2. **Record when each list was last confirmed,** per collector and album. Changing one code confirms only that code. Signing in, chatting or an automatic refresh never confirm stock. A confirmation applies to one version of the list, so a second device cannot confirm an old copy.
3. **Remind before hiding anything.**
   - At 14 days, show one in-app reminder: "Are your 12 duplicates still current?", with options to confirm or correct.
   - At 30 days, first try a staleness label.
   - If hiding turns out to be needed, hide only unconfirmed offers, and only from new searches.
   - Never delete automatically, change the ranking or cancel an accepted trade.
4. **Before accepting, show what I hand over and how many copies.** If copies are missing, "I no longer have it" opens a correction and a separate rejection. In an accepted trade, mutual cancellation and reporting stay available.
5. **Measure weekly, as totals with their denominators:**
   - Proposals rejected for stock, out of proposals answered.
   - Accepted trades with a missing copy or a no-show, out of all accepted trades. Record each cause separately and count each trade once. The [business plan](archive/BUSINESS_PLAN.md) sets the intervention threshold for this measure above 20%.
   - Searches with no result, so the few early collectors do not disappear.

## Contact and notifications in a later cycle

| Event                            | Proposed action                                                               | Stops when                                              |
| -------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------- |
| Proposal or cancellation request | Bell, and an optional push that opens the trade                               | Answered, expired or read                               |
| Unread messages                  | One notice per conversation every 15 minutes, no chat text on the lock screen | Read on any device, or blocked                          |
| Pending action                   | Optional daily email digest with a link into the app                          | Rechecked at send time; opting out takes effect at once |
| Support reply                    | History entry and a notice with the request number                            | The reply is read                                       |

**What exists today and what is missing:**

- The basic version shows the status of a request. A reply thread with support is missing.
- The email work on `feat/email-notifications` needs coordinating before a new queue is added.

**What push needs:**

- consent per device;
- a safe end of the subscription on sign-out;
- a test with the app closed.

**Delivery rules for every channel:**

- one send per event, recipient and channel;
- no second reminder once the notice has been read.

Sign-in codes stay independent of all of this.

## Before attachments go live

Migration `20261220120000_support_files.sql` was applied to staging and production on 20 December 2026. `supabase/checks/support_files.sql` passed on both.

Still to do:

- **Size limits.** Test a 5 MiB file, about 6.67 MiB of base64, through the real HTTP limit of the hosted API.
- **Retries and erasure.** Test parallel retries and account deletion.
- **Cost and retention.** Check the cost and set a retention period. Five requests an hour allow up to 25 MiB per account per hour.
- **Content.** The file signature check is not a malware check.
- **Access.**
  - Files can be read only through `admin_support_file`, by an owner.
  - A safe download in a support tool is still missing: no automatic preview, and no logging of content.
  - The admin dashboard stays aggregate only.
- **Compatibility.** The old path without a file keeps working.
- **Rollback.** Roll back the client first, then the two new RPCs. Keep open cases.
