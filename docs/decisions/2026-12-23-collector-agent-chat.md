# Collection assistant as a conversation

23 December 2026, owner. Amends [the pilot decision](2026-12-23-collector-agent-pilot.md).

**Decision.** The assistant is a chat, not a form. It must stay strictly free, so it runs on Cloudflare Workers AI within the free daily allocation. It follows the page language: the browser's on a first visit, then the EN/EL button.

- It is called AI Collector Assistant in both languages. A floating button on every screen except an open chat thread and the quick list opens it: a window on a wide screen, the full screen on a phone. The conversation survives moving between screens and is not stored.
- The window carries no processing notice (owner); the privacy notice describes what is sent.
- The model, `@cf/google/gemma-4-26b-a4b-it`, only recognises what the collector wants or writes a short reply. The app answers questions about stickers from the collection and lists collectors from the existing matching RPC, so the model cannot invent them.
- Changes are saved only after Confirm or "yes" to the sheet on screen. The assistant never sends messages or trade proposals.
- It can change a whole album or team at once: mark everything missing as owned, empty it, or drop all spares, with exceptions. Like any change, this waits for one confirmation and can be undone. Extra variants are not filled in unless the section consists of them.
- Minimise hides the window and keeps the conversation; close ends it. Escape minimises.
- Suggestion buttons and bare numbers are answered by the app alone, so they are immediate and keep working when the free quota is used up.
- Limits: 60 model calls per collector and 200 in total a day, 2,000 a month.

**Added on 24 December (owner).**

- The button is a circle at every width with the Tradio pack mark and the spark as a badge; its name appears on hover. The window header carries the same mark.
- There is no album menu. With one followed album the assistant works on it; with more it asks which one, with a button for each. A request made before the answer waits for it. The window shows the album's name, and "another album", in words or as a button, asks again. Opening another album on the page moves the conversation there and says so.
- A conversation ends after 30 minutes without use, so a collector who comes back the next day starts afresh. It is still not stored anywhere: saved changes live in the collection. An unsaved proposal and the undo button go with it; an unsent draft stays.

- Once a day at most, after 25 seconds on the app, a small bubble beside the button offers help for 12 seconds. It stays away if the assistant was opened that day. The device keeps only the time of the last offer.
- Released on tradio.gr for the owner's account only. Builds against production turn the flag on by default; `COLLECTOR_AGENT_OWNER_ID` on the server decides who sees the button. Every other signed-in visitor costs one refused access check per page load.

**Model choice.** On 23 December five free models answered five synthetic requests in Greek and English. Gemma 4 and GLM 4.7 Flash chose the right tool each time; Gemma's Greek was clearly better. gpt-oss-120b rejected one tool exchange and wrote long Markdown. Two others had been retired. This is a small sample, and Gemma took 3 to 12 seconds. With thinking switched off later that day, 22 phrases asked twice took 0.4 to 6.3 seconds, most about one, and each got a usable answer.

**Trade-offs.** The message, up to ten earlier turns, collection totals and the assistant's answers about the collector's stickers go to Workers AI; the privacy notice says so. Other collectors' names do not. Cloudflare can retire a model at short notice; the assistant then reports itself unavailable and declarations keep working.

**Rollback.** Set `EXPO_PUBLIC_COLLECTOR_AGENT=0` in the build, or clear `COLLECTOR_AGENT_OWNER_ID`.
