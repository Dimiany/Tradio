# Collector trust tiers

17 December 2026 · Proposed pilot thresholds

Only collector_card and each search result gain four top-level fields. The wire values of tier are new, trusted and top. Older clients ignore them. A badge is an activity indicator, never a guarantee of safety.

| Tier | completedTrades | completionRate | replyRate | Visible ratings | Mean |
| --- | ---: | ---: | ---: | ---: | ---: |
| Trusted | ≥3 | ≥80% | ≥60% | ≥1 | ≥4.0 |
| Top | ≥20 | ≥95% | ≥90% | ≥5 | ≥4.7 |

Use the highest qualifying tier. New is the baseline, including insufficient history and any open trade or message report against the collector. Filing a report does not lower the reporter's tier. Recompute on read after resolution. A false report can temporarily lower a badge. Review this risk and thresholds during the pilot. Never return report details or chat partners.

Count all completed trades across albums, including automatic completions. Divide by completions plus cancellations and expiries after acceptance. Use the existing public reputation mean and count with its visibility delay, deduplication and automatic ratings. Reply rate is the share of conversations with incoming visible text in the last 90 days where the collector sent visible text after the first such message within that window. Count each partner once. Ignore system and hidden messages. Rates are integer percentages rounded only for output, or null without opportunities.

Apply after catalogue changes are checked against the RPC bodies. With owner approval, stage before production and deploy before the UI. To roll back, restore the previous two RPC definitions with CREATE OR REPLACE as their owner, drop the private helper and three trust policies and revoke only the new chat column grants. No stored scores require backfill or deletion.
