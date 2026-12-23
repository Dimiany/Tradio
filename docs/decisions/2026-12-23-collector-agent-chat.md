# Collection assistant as a conversation

23 December 2026, owner. Amends [the pilot decision](2026-12-23-collector-agent-pilot.md).

**Decision.** The assistant is a chat, not a form. It must stay strictly free, so it runs on Cloudflare Workers AI within the free daily allocation. It follows the page language: the browser's on a first visit, then the EN/EL button.

- The model, `@cf/google/gemma-4-26b-a4b-it`, only recognises what the collector wants or writes a short reply. The app answers questions about stickers from the collection and lists collectors from the existing matching RPC, so the model cannot invent them.
- Changes are saved only after Confirm or "yes" to the sheet on screen. The assistant never sends messages or trade proposals.
- Limits: 60 model calls per collector and 200 in total a day, 2,000 a month.

**Model choice.** On 23 December five free models answered five synthetic requests in Greek and English. Gemma 4 and GLM 4.7 Flash chose the right tool each time; Gemma's Greek was clearly better. gpt-oss-120b rejected one tool exchange and wrote long Markdown. Two others had been retired. This is a small sample, and Gemma took 3 to 12 seconds.

**Trade-offs.** The message, up to ten earlier turns, collection totals and the assistant's answers about the collector's stickers go to Workers AI; the privacy notice says so. Other collectors' names do not. Cloudflare can retire a model at short notice; the assistant then reports itself unavailable and declarations keep working.

**Rollback.** Turn off the build flag, or clear `COLLECTOR_AGENT_OWNER_ID`.
