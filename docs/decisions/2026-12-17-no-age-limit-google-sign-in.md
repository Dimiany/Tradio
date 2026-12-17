# No age limit and Google sign-in

17 December 2026. Decided by the owner.

## Decision

- Tradio has no age limit. The 18+ checkbox, the server check and the 18+ text in the terms and privacy notice are gone (migration `001400_no_age_limit`). The join date on collector cards now comes from `profiles.created_at`. Attestations of earlier accounts stay until the legal review decides.
- Collectors can sign in with Google on the web. The button appears when the build sets `EXPO_PUBLIC_AUTH_GOOGLE=1`. The web client then uses PKCE even in email-code mode. Google sends no terms acceptance, so new Google accounts accept the terms in the first-sign-in wizard.

## Trade-offs

- A larger audience, since many collectors are children and teenagers. In exchange: in Greece, processing based on consent needs a parent's consent under 15 (Law 4624/2019), the Digital Services Act adds duties to protect minors, and chat with in-person meetings carries a grooming risk. These are open questions in `docs/legal-review.md`.
- Google sign-in removes the password step. Supabase Auth stores the Google name and picture link, which the app does not show. The privacy notice says so. Each Supabase project needs its own OAuth client. Staging has none yet.

## Rollback

- Google: unset the build variable (the button disappears) and disable the provider in Auth. Existing Google accounts then cannot sign in until a password is set by recovery.
- Age: see the rollback notes in migration `001400`.
