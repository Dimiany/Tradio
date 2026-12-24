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

`album` is the album on screen and is required with a message. A conversation
also sends `history` (up to ten `{ role, text }` turns) and `counts` (`have`,
`missing`, `spares`). `{"access":true}` checks visibility. Responses declare
`version: 10` and a `result`: `access`, `reply` (with `reply`, plain text) or
`actions` (with `album` and `actions`, up to five steps in order).

| Action       | Fields                                                                  | The app then                                                          |
| ------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `proposal`   | `kind` (add, remove, duplicates, missing), stickers                     | Shows the change; saves only after confirmation                       |
| `bulk`       | `action` (complete, clear, clear_spares), `team`, stickers to leave out | Shows one change for the album or team; saves only after confirmation |
| `undo`       | None                                                                    | Takes back the last change saved in the chat                          |
| `help`       | None                                                                    | Shows examples of what to ask                                         |
| `lookup`     | Stickers                                                                | Answers from the collection                                           |
| `collectors` | Stickers, empty for "who can I swap with"                               | Fetches matches through the existing RPC                              |
| `list`       | `status` (missing, spares), `team`                                      | Lists the codes by section                                            |
| `progress`   | None                                                                    | Shows totals                                                          |
| `trades`     | None                                                                    | Lists open trades                                                     |
| `open`       | `screen`                                                                | Navigates                                                             |
| `album`      | `album`, one the collector follows                                      | Switches album and asks again if more was wanted                      |

Stickers are `entries: [{ code, printed, quantity }]`, `invalid: string[]` and
`names: string[]`. The function checks codes against the catalogue; the app looks
names up with its album search and asks when a name fits several stickers.

An explicit declaration ("Duplicates …", "Missing …") is parsed without a model,
and the app answers its own suggestion buttons and bare numbers without calling
this function. For anything else the model calls tools or writes a short reply.
It never receives trades or other collectors' names. If one requested step is not
usable the model is asked once more, which counts as a second call, and then the
whole answer is refused (422), so nothing is skipped quietly.

A duplicates proposal sets spare quantities for the listed codes; add and remove
move copies. Codes that are not in the album block confirmation until the
collector drops them. An empty album can begin in the corresponding simple mode;
an album with existing tracking must already use a compatible mode. A saved
change can be undone from the conversation while the album has not changed since.

Errors return an `error` field. HTTP 400 covers malformed input, 401
invalid authentication, 403 disabled access, 404 an unavailable album, 405 an
unsupported method, 422 an answer the app cannot use, 429 model quota and 503
an unavailable catalogue or model.

## Settings and quotas

The app flag `EXPO_PUBLIC_COLLECTOR_AGENT` (`1` or `0`) defaults to on in builds against production Supabase and off elsewhere.

| Environment name                                                  | Purpose                                                                                      |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` or `SUPABASE_ANON_KEY` | Supabase Auth and read-only catalogue access using the caller's token                        |
| `COLLECTOR_AGENT_OWNER_ID`                                        | Single pilot account, server-side only                                                       |
| `CF_ACCOUNT_ID`, `CF_API_TOKEN`                                   | Workers AI access                                                                            |
| `COLLECTOR_AGENT_BUDGET_URL`, `COLLECTOR_AGENT_BUDGET_TOKEN`      | Budget Worker endpoint and its shared credential                                             |
| `COLLECTOR_AGENT_SUBJECT_KEY`                                     | HMAC key for the usage counter's account key; held only by the function, never by the Worker |

Conversation uses `@cf/google/gemma-4-26b-a4b-it` through the Workers AI
OpenAI-compatible endpoint, without an AI Gateway, so no gateway logs payloads.
Thinking is off: it made answers several times slower and could use up the
tokens before an answer. Replies follow the page language. The app renders them as plain text.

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

| Step                           | Staging                | Production             |
| ------------------------------ | ---------------------- | ---------------------- |
| Migration `20261223121000`     | Applied                | Applied                |
| Function `collector-agent`     | Response version 10    | Response version 10    |
| `bulk`, `undo` and `help`      | Deployed               | Deployed               |
| `COLLECTOR_AGENT_OWNER_ID`     | Synthetic test account | Owner's account        |
| Budget Worker and its settings | Not configured         | Configured             |
| App flag                       | Local test build only  | Off; on in the preview |

The older, manually
deployed `Collector-agent` (capital C, revision 10) is still active in
production and separate from this function. Removing it needs the owner's
approval. `CF_ACCOUNT_ID` and `CF_API_TOKEN` are shared with this function, so
keep them if model answers are wanted later.

To roll back, disable the app flag and remove `COLLECTOR_AGENT_OWNER_ID`
through the approved hosted-change workflow. The new catalogue metadata can
remain.
