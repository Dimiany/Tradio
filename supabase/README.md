# Supabase operations

What the database does is in [docs/behaviour.md](../docs/behaviour.md) and [docs/architecture.md](../docs/architecture.md#database-supabase). Every hosted change needs the owner's approval.

| Project | Ref |
| --- | --- |
| Production (Frankfurt) | `zztwmvjrddrvnxcpnvba` |
| Staging (the CLI link) | `bdbvleiixcpfplpuyepx` |

## Applying migrations to a hosted project

Do all steps on staging, then on production, then merge the client that needs the migration.

1. **Backup.** Confirm that the last [daily backup](#backups) succeeded.
2. **Review.** Compare `npx supabase migration list` for the target with `migrations/`. If they disagree, stop and reconcile with `migration repair`; never replay a file because its log entry is missing.
3. **Apply.** `npx supabase db push --remote=<ref>`. Production also needs `-p` with the password in `$HOME/.tradio-production-db-password`; never print it. Stop on failure.
4. **Verify.** `npx supabase db query --remote=<ref> -f supabase/checks/rollout_status.sql`, plus the check file for the roles you changed. Every row must be true.
5. **Smoke test** the changed flow with test accounts on a build that points at this project.

Do not use `--read-only` to look at `private.*`: row-level security hides the rows and the result looks empty. Use plain `select` statements without it.

## Auth settings

Change only what you mean to: put a minimal `supabase/config.jsonc` with just those properties in a scratch directory, run `config diff`, then `config push --remote=<ref> --workdir <dir> --yes`. Never push the local configuration to a hosted project. Secrets go in as `env(NAME)` read from files under `$HOME`: `.tradio-google-oauth-secret`, `.tradio-resend-api-key`.

Hosted baseline before the [six-digit rollout](#sign-up-code-rollout):

- Required: email confirmation, 8+ characters with `letters_digits`, eight-digit codes valid for ten minutes.
- Site URL `https://tradio.gr`, redirects `https://tradio.gr/**`; `http://localhost:8081` only on staging.
- Google needs its own OAuth client per project with redirect URI `https://<ref>.supabase.co/auth/v1/callback`, and a consent screen that links to the privacy page and terms.

### Sign-up code rollout

First deploy a client accepting both six and eight digits. With owner approval, on staging first, update only the confirmation template from [code.html](templates/code.html) and set email OTP length to 6. Keep confirmations enabled, expiry at 600 seconds and resend interval at 60 seconds. Check a fresh sign-up, resend, sign-in and password reset before repeating in production. Old clients that require eight digits need a refresh. Roll back by restoring length 8 before rolling back the client. The disposable local Site URL also enables a confirmation link for the legacy link-mode test.

## Disposable local development

Not available on the owner's machine (no Docker); CI runs this stack in [accounts.yml](../.github/workflows/accounts.yml).

1. Install Docker and [Supabase CLI](https://supabase.com/docs/guides/local-development) 3.6.0. Run `supabase start` from the repository root. It applies the migrations to a fresh local stack. Avoid running two stacks on the same ports.
2. Copy `.env.example` to the ignored `.env.local`. Set the URL to `http://127.0.0.1:54321` on the local web client or `http://10.0.2.2:54321` on the Android emulator. Copy only the publishable value from local CLI status. Never paste status output into chat, logs or source control. The local stack must not be exposed publicly.
3. Restart Expo with `npm run web`. Open `#signup`, enter a test email and a password of at least 8 characters with upper and lower case letters, a digit and a symbol (the local stack also requires both cases), then accept the terms. Use the six-digit code in the local Mailpit inbox at `http://127.0.0.1:54324`. Messages stay in that disposable stack. If Mailpit shows a link instead of a code, restart its Auth container after the template gateway is healthy. See [local templates](https://supabase.com/docs/guides/local-development/customizing-email-templates).
4. Set an alias, language and optional swap area. Save, sign out and sign back in to verify. To recover access select **Forgot password?**, open the emailed link (any device) and set a new password there; every session then ends and you sign in again.
5. For an empty signed-in inventory choose **Copy guest collection** only if it belongs to you. Confirm the upload. If the device has an older collection for this account, you may upload that instead. The app never merges these sources automatically or deletes the originals.

## Hosted staging with default email links

Use the staging URL and publishable client key from the dashboard in the ignored `.env.local` file. Set `EXPO_PUBLIC_AUTH_EMAIL_MODE=link` and restart Expo. Keep the local Docker configuration separate. Never push the entire local Auth configuration to staging.

Set the staging Site URL to `http://localhost:8081`. Run `npm run web` on port 8081 and open [Profile](http://localhost:8081/#profile). Create a separate collector account with a Supabase team member email and a unique password that meets the rules (8+ characters with a letter, a digit and a symbol). The [default sender](https://supabase.com/docs/guides/auth/auth-smtp) restricts recipients and delivery volume. Configure custom SMTP before inviting external testers.

Open confirmation and recovery links in the same browser profile on the same computer. The web client stores a PKCE verifier in local storage to complete the redirect. Continue in the tab that opens. In link mode, use the website for registration and recovery. Confirmed users can sign in on mobile.

## Backups

[Database backup](../.github/workflows/backup.yml) runs every day at 03:00 UTC and on demand (Actions → Database backup → Run workflow). For each project it dumps roles, schema and data with the Supabase CLI, data including `auth`. It encrypts the archive with AES-256 before upload and keeps it as a workflow artifact for 30 days. The repository is private, but the archive still holds account emails and profiles, so it is never stored unencrypted.

Repository secrets, set with `gh secret set <name>` so the value never passes through a chat or a file:

- `STAGING_DB_URL`: the project's Session pooler URI (port 5432) with the database password. GitHub runners have no IPv6, so the direct connection does not work there. Use a password of letters and digits, or URL-encode it.
- `BACKUP_PASSPHRASE`: a long random phrase. Keep a copy in a password manager: without it no backup can be opened.

Production (`tradio-production`, eu-central-1) uses the `PRODUCTION_DB_URL` secret: the Session pooler URI on `aws-0-eu-central-1.pooler.supabase.com:5432`.

Restore into a new, empty project, never over a shared database:

```sh
gh run download <run id> -n tradio-staging-YYYY-MM-DD
gpg -d tradio-staging-YYYY-MM-DD.tar.gz.gpg | tar -xzf -
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' --file data.sql \
  --dbname "<new project's Session pooler URI>"
```

Then record the applied migrations with `supabase migration repair --status applied <version>` and run [`checks/rollout_status.sql`](checks/rollout_status.sql) on the new project. Test a restore once a month: a backup that was never restored is untested. The privacy notice must state that backups exist and how long they are kept.
