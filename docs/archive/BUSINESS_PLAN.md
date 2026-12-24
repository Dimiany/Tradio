# Collectors | Business plan

16 December 2026 · Greece pilot · [Technical implementation plan](IMPLEMENTATION_PLAN.md)

## Decision

Run a four-week, adults-only trial in Athens and Piraeus for **Panini EuroLeague 2026–2027**. Start with two public swap venues and recurring time slots. One collector should be able to scan a pack, see “you can each fill six gaps” and reserve those six pairs for Saturday. The website handles bulk entry at home. The phone handles scanning and handover.

The business depends on how many people can exchange stickers **in the same place and week**. Spend the first €300 on testing that condition before buying ads or developing social features. Treat the first season as a validation project. A single local album is unlikely to fund a developer.

### Assumptions and scope

- One solo developer using GPT 6.3 Astra, Greek and English interfaces, Android, iOS and responsive web. No publisher, club or venue agreements assumed. Athens is a launch hypothesis chosen to concentrate recruitment.
- One physical collection per account per edition, one copy kept per number. Equal numbers of distinct stickers change hands. No cash, shipping, guaranteed valuations, home addresses or direct messaging in the pilot.
- Both [Stickers](https://stckrs.app/albums/2026/euroleague-basketball-2026-27/) and [LastSticker](https://www.laststicker.com/publishers/panini/) list 508 stickers. This is a working size estimate. Verify the Greek printing, inserts, numbering and availability independently before inviting users.

## Customers and alternatives

| Priority segment | Problem | Reason to return |
|---|---|---|
| Adults trading weekly near a shop or fan group | Keeping duplicate lists up to date across several conversations | Reserved copies disappear from available stock immediately |
| Parents managing a family album themselves | Sorting packs and arranging safe exchanges | One adult account, quick quantity entry and a staffed venue |
| Collectors down to their final few gaps | Long lists yield few useful replies | See specific reciprocal offers and approximate travel distance |
| Shop owners and group organizers | Unpredictable attendance and manual introductions | A regular swap slot with aggregate attendance and completion counts |

| Alternative | Existing advantage | What the pilot must prove |
|---|---|---|
| [LastSticker](https://www.laststicker.com/about) | Large catalogue, personal lists and automated swap discovery, including the target season in its [catalogue](https://www.laststicker.com/publishers/panini/) | Local reservations lead to faster completed exchanges |
| [Stickers](https://stckrs.app/albums/2026/euroleague-basketball-2026-27/) | Already tracks this album, including missing and duplicate stickers | A collector will switch or import a list for a concrete nearby offer |
| Paper, spreadsheets and group chats | Familiar, free and already connected to trusted people | Bulk entry plus live counts save time after each exchange |
| In-person swap tables and buying singles | Immediate inspection or certainty of getting one specific number | Prearranged bundles reduce sorting time and unnecessary trips |

Interview ten active traders using their current method. Time the work from opening a list to agreeing on an exchange. Repeat with the prototype. Aim to halve the median time without increasing corrections. Ask dropouts whether the issue was entry effort, travel, trust or no reciprocal stock.

## How large could the first market be?

[ELSTAT’s 2021 Attica census](https://census2021results.statistics.gr/perifereies/attiki) counted 3,814,064 residents. Subtracting the 0–9 and 10–19 groups gives **3,126,816 aged 20+**, a conservative geographic denominator that excludes 18–19-year-olds. There is no verified local album sell-through figure in this model. The rates below are sensitivity tests, and each adult represents at most one account.

| Seasonal funnel for Attica | Low | Base | High |
|---|---:|---:|---:|
| Adults managing this edition, assumed share | 0.05% | 0.20% | 0.50% |
| Potential accounts, rounded | 1,563 | 6,254 | 15,634 |
| Can reach a pilot venue and willing to use a digital swap tool | 20% | 30% | 40% |
| Serviceable accounts | 313 | 1,876 | 6,254 |
| Share activated this season | 10% | 15% | 20% |
| Obtainable activated accounts | **31** | **281** | **1,251** |

Calculate with unrounded inputs. Activation means entering at least 20 distinct owned numbers and one spare. Seasonal accounts and monthly active users (MAU) measure different things. Reaching 10k or 100k MAU would require expansion across editions and regions. For expansion, sum verified buying households by edition and city, then subtract overlapping households using voluntary survey data.

Ask five stores for weekly starter-album sales, reorder dates and approximate repeat purchases. Sample 100 adult buyers across venues and days for travel willingness and current tools. Track unique activations per shop code. Use these observations to replace funnel assumptions, allowing for buyers visiting several stores and shops that attract unusually keen fans.

## First-album launch

| When | Action and owner | Evidence to collect |
|---|---|---|
| Before full development | Founder verifies stock and numbering, secures two staffed shop slots and recruits 30 adults through organizers with permission | Run a manual matching session with opt-in number lists. Proceed if at least ten pairs can each swap three numbers. Delete lists after the session |
| Week 1 of live pilot | Founder helps 40 collectors enter stock at one venue. Give each shop a separate QR landing link | Measure entry time, scan corrections and activation by source |
| Week 2 | Open the second slot if the first group has enough matches. Give confirmed traders a generic invite link to share | Target 80 signups cumulatively. Check how many users find a partner within 48 hours |
| Weeks 3–4 | Repeat the same slots, interview no-shows and adjust travel bands or times | Target 120 signups, 60 activations and 15 unique completed trades during week four |
| Following month | Repeat in one adjacent area only after passing the thresholds below | Compare cost per activation, repeat trades and safety workload by cohort |

Cap the test at €60 printing, €140 venue assistance and €100 local promotion after organic recruitment works. At 60 activations that is €5 per activation excluding labor. Track paid and organic cohorts separately.

**Go/no-go.** Count each trade once after both confirmations. Track weekly completed trades per 100 weekly active collectors alongside raw counts. Require at least 60% of newly activated, discoverable users to have a reciprocal match within 48 hours, 30% to complete a trade in seven days and 25% to return in days 22–28. Evaluate mature cohorts only, with at least 50 eligible users and two consecutive passing weekly reviews. Pause expansion for unresolved serious safety reports. If matches are scarce, concentrate sessions in one venue. If matches abound but handovers fail, test different times and reminders before adding another album.

## Revenue experiments

Keep inventory, scanning, matching, safety and trading free. Charging for access to partners reduces the value of the service for everyone.

| Option | Test price, assumed | Decision rule |
|---|---:|---|
| Collector season pass for advanced stats, themes and printable layouts | €4.99 per season | Show a clearly labeled interest button after a second trade. Build billing only after at least 5% of 100 eligible users express interest |
| Organizer plan for event scheduling and anonymized turnout reports | €25 per venue per month | Seek three paying shops after two successful events each. Suppress small cohorts and never sell member data |
| Clearly disclosed shop sponsorship of a swap day | €75 per event | Repeat only if the sponsor renews and attendance improves. Keep sponsorship out of rankings |

At 281 activated users, 5% paying yields about **€70 gross per season**. Three shops paying for four months yield €300 gross. Even combined, €370 barely covers the €300 launch test before hosting, taxes, payment fees, support or labor. A €4.99 pass at 5% conversion generates about €0.25 per activation before deductions. Avoid recurring paid acquisition at €5. Prioritize repeat venue contracts and organic referrals. Review store billing rules and tax treatment before collecting money.

## Monthly operating budget

USD before taxes, one production project, 30 days. MAU means distinct authenticated users in a month. These are modeled costs at steady usage, with no paid image processing, SMS, chat attachments or always-on staging. Rates checked 16 December 2026.

| Monthly item | 1k MAU | 10k MAU | 100k MAU |
|---|---:|---:|---:|
| Supabase Pro including compute after credit | $25 Micro | $30 Small | $125 Large |
| Database disk at 2 / 8 / 50 GB | $0 extra | $0 extra | $5.25 extra |
| Uncached egress at 5 / 50 / 500 GB | $0 extra | $0 extra | $22.50 extra |
| Realtime messages at 0.12 / 1.2 / 12 million | $0 extra | $0 extra | $17.50 extra |
| Peak sockets at 20 / 200 / 2,000 | $0 extra | $0 extra | $20 extra |
| Auth within included MAU and static website | $0 extra | $0 extra | $0 extra |
| Transactional email at 400 / 4,000 / 40,000 sends | $0 | $20 | $20 |
| Domain, monitoring and independent backup allowance | $5 | $15 | $55 |
| **Monthly infrastructure** | **$30** | **$65** | **$265.25** |
| Illustrative moderation and support at $20/hour for 5 / 20 / 150 hours | $100 | $400 | $3,000 |
| **Total including support time** | **$130** | **$465** | **$3,265.25** |

- [Supabase pricing](https://supabase.com/pricing) gives a $25 base, $10 compute credit, 100k MAU, 8 GB disk and 250 GB uncached egress. Add $0.125 per excess disk GB and $0.09 per excess egress GB. Assume 5 MB per MAU and roughly 250 nonzero inventory rows per user. Size disk and compute from load tests including indexes, history and headroom. Use Free for disposable testing.
- [Realtime rates](https://supabase.com/docs/guides/realtime/pricing) include 5M messages and 500 peak connections on Pro. Budget 120 billed messages per MAU including fan-out and 2% peak sockets. Round excess sockets up to 1,000-unit packs at $10. Excess messages cost $2.50 per million. At 100k MAU, doubling messages adds $30 and doubling egress adds $45. A crowded event could also require a larger database.
- [Resend](https://www.resend.com/pricing?product=transactional) Free allows 3,000 monthly and 100 daily. Move to $20 for 50k before a launch burst. Assume password login with email verification and resets. [Cloudflare static assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) incur no request charge for static delivery.
- Excludes developer time, GPT 6.3 Astra development costs, devices, distribution memberships, build services, legal review, licensing and promotion. Track those separately from monthly usage. Budget 13–16 full-time developer weeks including contingency. At an illustrative €500/week opportunity cost that is €6,500–€8,000. Obtain quotes for rights and legal review before public launch. At 100k MAU plan for additional operating staff.

## Rights, privacy and safety

These are launch decisions for review with Greek counsel. Reassess before expanding jurisdictions or adding chat.

| Issue | Launch action |
|---|---|
| Panini, EuroLeague and team marks | Use a separately cleared product name. Identify the edition in plain text only where necessary. Avoid marks in branding, icons, domains or implied endorsements. Display “Independent collector tool. No affiliation with Panini or EuroLeague.” Review the actual presentation under [EU Trade Mark Regulation, Art. 14](https://eur-lex.europa.eu/eli/reg/2017/1001/oj/eng). A disclaimer alone gives no permission |
| Sticker art, portraits and checklists | Use original numbered tiles. Process scans locally and discard frames. Independently document factual codes from lawfully obtained material and record provenance. Obtain rights before displaying scans, logos, photos or training on art. Review [copyright, Arts. 2–3](https://eur-lex.europa.eu/eli/dir/2001/29/oj?locale=en) and [database protection, Art. 7](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex%3A31996L0009) before any bulk import |
| Location and discovery | Treat linked area and trade history as personal data. Offer inventory without discovery. Ask separately for opt-in to a chosen broad area and partner suggestions. Show distance bands only, allow withdrawal immediately and delete the area. No GPS trail. Document consent and its withdrawal, contract necessity for core account functions and a balancing test for abuse prevention under [GDPR Arts. 5–7, 13 and 25](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/) |
| Accountability | Identify the controller, publish notices and a rights contact, enable access, correction, export and deletion. Sign processor agreements, review international transfers even with EU hosting, screen for a DPIA and conduct one where high risk is likely. Maintain a breach procedure including supervisory notification within 72 hours where required. See [GDPR Arts. 12–22, 28, 32–35 and 44–49](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/) |
| Children | Adult-operated accounts only. Age-screen before registration, prohibit child profiles and suspend suspected underage discovery pending review. Self-declaration can fail. Review proportionate age assurance before launch. Greece sets 15 for consent-based information society services offered directly to children under [Law 4624/2019, Art. 21](https://www.dpa.gr/sites/default/files/2020-08/LAW%204624_2019_EN_TRANSLATED%20BY%20THE%20HDPA.PDF) and [GDPR Art. 8](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/). That threshold does not authorize meetups. Any youth version needs a separate safety assessment, applicable parental authorization and no adult–minor discovery or chat |

## Operating risks and responses

| Warning sign | Owner and action |
|---|---|
| Stale stock or no-shows exceed 20% of accepted swaps | Founder shortens reservations, requests stock reconfirmation and reviews venue timing |
| Harassment, suspected minors or unsafe meetings | Duty moderator handles urgent flags immediately during events, disables discovery, separates parties and records the decision. Publish staffed hours and emergency guidance. Pause unattended sessions |
| Bad scans cause more than 1 correction per 100 suggestions | Developer disables the affected template and keeps number entry available |
| Database delays or spend approaching 80% of budget | Developer batches updates, checks query plans and limits background refresh before increasing capacity |
| Season ends or publisher objects | Founder can disable an edition, preserve private export where lawful and review rights. Validate next-season demand through venue commitments before investing |

**First investment decision:** recruit the two venues, verify the physical edition and run the 30-person matching session. The most useful early result is how many people leave with an agreed swap.
