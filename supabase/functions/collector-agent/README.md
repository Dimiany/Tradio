# Collector agent

The pilot uses Supabase Auth and a read-only catalogue RPC. The Edge Function
proposes simple list edits or returns plain text. The app commits a proposal
through the existing revision-checked inventory workflow only after the user
confirms. The function can read catalogue data and has no access to write
inventory, send chat messages or create trade proposals.

## Request and responses

POST with a Supabase user bearer token and the normal publishable key. Legacy JWT
verification is disabled in `supabase/config.jsonc`. The Edge Function validates
the token with Supabase Auth and checks the account against the pilot setting.

```json
{
  "message": "Duplicates S250 ×2, 233–236",
  "locale": "en",
  "album": "euroleague-2026-27"
}
```

The optional album comes from the current screen or a choice from the collector's
shelf. A conversation also sends `history` (up to ten `{ role, text }` turns) and
`counts` (`have`, `missing`, `spares`). `{"access":true}` checks visibility.
Responses declare `version: 9` and a `result`.

| Result       | Additional fields                                                                                           |
| ------------ | ----------------------------------------------------------------------------------------------------------- |
| `access`     | None                                                                                                        |
| `needsAlbum` | `question`, `albums: [{ id, el, en }]`                                                                      |
| `proposal`   | `album`, `kind` (add, duplicates or missing), `entries: [{ code, printed, quantity }]`, `invalid: string[]` |
| `lookup`     | `album`, `entries`, `invalid`; the app answers from the collection                                          |
| `collectors` | `album`; the app fetches matches itself                                                                     |
| `reply`      | `reply` (plain text)                                                                                        |

An explicit declaration ("Duplicates …", "Missing …") is parsed without a model.
For anything else the model picks one tool or writes a short reply. It never
receives other collectors' names, and every code it names is checked against the
catalogue. An unusable model answer returns 503, never a guess.

The catalogue supplies canonical and printed codes. Invalid entries block
confirmation. A duplicates proposal sets spare quantities for the listed
codes. An add proposal records new copies in a full collection and removes found
stickers from a missing-only list. A missing proposal adds the listed codes to the missing-only list.
An empty album can begin in the corresponding simple mode. An album with
existing tracking must already use the compatible mode. Mixed declarations
require separate messages.

Errors return an `error` field. HTTP 400 covers malformed or mixed input, 401
invalid authentication, 403 disabled access, 404 an unavailable album, 405 an
unsupported method, 429 model quota and 503 catalogue unavailability.

## Settings and quotas

The app flag `EXPO_PUBLIC_COLLECTOR_AGENT=1` defaults to off.

| Environment name                                                  | Purpose                                                                                      |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` or `SUPABASE_ANON_KEY` | Supabase Auth and read-only catalogue access using the caller's token                        |
| `COLLECTOR_AGENT_OWNER_ID`                                        | Single pilot account, server-side only                                                       |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN`                                   | Workers AI access                                                                            |
| `COLLECTOR_AGENT_BUDGET_URL`, `COLLECTOR_AGENT_BUDGET_TOKEN`      | Budget Worker endpoint and its shared credential                                             |
| `COLLECTOR_AGENT_SUBJECT_KEY`                                     | HMAC key for the usage counter's account key; held only by the function, never by the Worker |

Conversation uses `@cf/google/gemma-4-26b-a4b-it` through the Workers AI
OpenAI-compatible endpoint, without an AI Gateway, so no gateway logs payloads.
Replies follow the page language. The app renders them as plain text.

The optional Worker in `workers/collector-agent-budget` reserves calls before
inference. It allows up to 60 calls per user per UTC day, 200 total per UTC day
and 2,000 total per UTC month. The input and output are bounded. A failed quota
check skips inference. The Worker keeps numeric counters under a pseudonymous
account key (an HMAC of the account id with `COLLECTOR_AGENT_SUBJECT_KEY`) and
receives no prompts. Without that key the function skips inference. Workers Free enforces the account-wide
10,000-Neuron daily allowance. Workers Paid can incur charges, so verify the
account plan before enabling the model. See [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
and [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## Rollout and rollback

State on 23 December 2026:

| Step                           | Staging                | Production      |
| ------------------------------ | ---------------------- | --------------- |
| Migration `20261223121000`     | Applied                | Applied         |
| Function `collector-agent`     | Version 1              | Version 1       |
| `COLLECTOR_AGENT_OWNER_ID`     | Synthetic test account | Owner's account |
| Budget Worker and its settings | Not configured         | Not configured  |
| App flag                       | Local test build only  | Off             |

The deployed function is response version 8; the conversation needs version 9.
Without the budget Worker, conversation answers "unavailable";
declarations of duplicates and missing stickers work. The older, manually
deployed `Collector-agent` (capital C, revision 10) is still active in
production and separate from this function. Removing it needs the owner's
approval. `CF_ACCOUNT_ID` and `CF_API_TOKEN` are shared with this function, so
keep them if model answers are wanted later.

To roll back, disable the app flag and remove `COLLECTOR_AGENT_OWNER_ID`
through the approved hosted-change workflow. The new catalogue metadata can
remain.
