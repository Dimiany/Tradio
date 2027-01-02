# Suggestions from the same country

**Decision (owner).** The filters in trade suggestions are all, same country and same city. "Within 15 km" is gone.

**Why.** Only Athens and Piraeus had a stored distance, so the 15 km filter found nobody from any other pair of cities.

**Trade-offs.**

- No new data is stored or shown. The country of each area already existed for the sticker watch.
- In a large country the filter still includes people far away. The area stands beside each name.
- "Other" is not a country, so its collectors appear only under "All".

**Rollback.** Restore the previous client, then follow the header of `20270102100000_same_country.sql`.
