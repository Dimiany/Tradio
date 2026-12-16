# Account setup

## Scope

The app always offers guest mode. With an account backend configured, Profile also supports password sign-up, email confirmation, sign-in, recovery and local-session sign-out. The pilot requires self-attestation of age 18+. This is not proof of age. Use test identities while safety and legal reviews are pending.

The server keeps email in Auth. The only application RPCs are `collector_profile` and `save_collector_profile`. Both run with the caller’s limited permissions. Identity comes from the authenticated session. Aliases are unique ignoring case. Saving Athens or Piraeus requires explicit consent, and saving **No area** deletes that location. Consent history retains the decision and time without the former area. Discovery is off. There is no GPS collection.

App sessions live in memory on both mobile and web. Reload or restart to return to guest mode. Select **Sign out** to request session revocation. No access or refresh tokens are written to AsyncStorage. On account changes the app discards editing state, drafts, undo and activity. Device storage still holds separate unencrypted inventories by account ID. Use a private device. Account deletion, encrypted native persistence, shared-device cleanup and cloud inventory are future work.

## Disposable local development

1. Install Docker and [Supabase CLI](https://supabase.com/docs/guides/local-development) 3.6.0. Run `supabase start` from the repository root. It applies the migrations to a fresh local stack. Avoid running two stacks on the same ports.
2. Copy `.env.example` to the ignored `.env.local`. Set the URL to `http://127.0.0.1:54321` on the local web client or `http://10.0.2.2:54321` on the Android emulator. Copy only the publishable value from local CLI status. Never paste status output into chat, logs or source control. The local stack must not be exposed publicly.
3. Restart Expo with `npm run web`. Choose **Profile → Create account**, enter a test email and a password of at least 12 characters, then attest age. Use the eight-digit code in the local Mailpit inbox at `http://127.0.0.1:54324`. Messages stay in that disposable stack. If Mailpit shows a link instead of a code, restart its Auth container after the template gateway is healthy. See [local templates](https://supabase.com/docs/guides/local-development/customizing-email-templates).
4. Set an alias, language and optional swap area. Save, sign out and sign back in to verify. To recover access select **Forgot password?**, verify the recovery code, then set **New password** on the profile screen.
5. For a guest inventory, use **Copy guest collection** only if it belongs to you. Confirm the copy. This creates a separate local snapshot, leaves the guest copy intact and never uploads counts. It is offered only for an empty account inventory.

## Verification and release

- `npm run test:db` runs the migration with PGlite and simulated Auth roles entirely in memory. It checks grants, inactive users, cross-user access, duplicate aliases, invalid location rollback and withdrawal.
- [Account integration](../.github/workflows/accounts.yml) starts a separate Supabase stack on a disposable Linux runner. It exercises Supabase Auth, PostgREST and local email on loopback with two synthetic identities. The browser test requires `LOCAL_ACCOUNTS_TEST=1` and its own build against that stack. Guest CI uses a separate build.
- For staging use a dedicated empty project in the intended region. The migration adds an Auth insert trigger that rejects registrations without the boolean adult attestation. Do not apply to a shared Auth deployment or existing accounts without a migration review and backfill plan. Expose only the public schema through the Data API. Require email confirmation and 12-character passwords. Configure eight-digit email codes with a ten-minute lifetime and use [the code template](templates/code.html) for confirmation and recovery. Configure a verified sender, rate limits and allowed redirect origins. Review the migration in staging before any production rollout.
- Only a public project URL and publishable client key belong in Expo configuration. These values are visible in bundles. Database passwords, secret keys, service-role credentials and SMTP configuration belong outside the client. A client-side validation check cannot protect secrets inlined during a build.
- To disable account access in a test release, remove the public configuration and rebuild. This leaves backend records intact. For a server shutdown, disable signups and revoke RPC access as well. Preserve data before any rollback and use reviewed forward migrations.