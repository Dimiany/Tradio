# Provenance: Panini FIFA World Cup 2026 sticker checklist

All sources accessed on 2026-12-17 with plain HTTP GET requests (curl, browser User-Agent, about 1 request per second for the scanini team pages). Only text (code, name, section) was extracted. No images were stored or used.

## Sources

| Key | URL | Covered | Status |
| --- | --- | --- | --- |
| `panini` (official, structure only) | https://www.paninigroup.com/en/wc26pack-contents | 980 total; 48 teams x 20 (18 players, 1 team photo, 1 official badge); 20 special stickers coded `FWC`; code format `CAN 1 … CAN 20`; "Extra Sticker (not part of the main collection)" about 1 per 100 packets. **No names.** Says the index on album page 1 locates the teams. | OK |
| `scanini` | https://scanini.app/albums/world-cup-2026 plus the 50 pages `https://scanini.app/teams/<slug>` (48 teams, `panini`, `world-cup-history`), and https://scanini.app/panini-world-cup-2026-checklist-pdf (structure text) | All 980 codes with names. Codes printed with a space (`MEX 1`, `FWC 1`, `00`). | OK |
| `checklistinsider` | https://www.checklistinsider.com/2026-panini-fifa-world-cup-sticker | All 980 codes with names (codes without a space, `MEX1`); also Coca-Cola, Extra Sticker and Update lists and parallel odds. Marked "SUBJECT TO CHANGE". | OK |
| `cartophilic` | https://cartophilic-info-exch.blogspot.com/2026/03/panini-fifa-world-cup-2026-mexusacan-09_030880692.html (Football Cartophilic Info Exchange, post "Panini - FIFA World Cup 2026 (09) - Checklist") | All 980 codes with names (`MEX-1.` format), crowd-sourced from collectors' photos and lists, completed 19-04-2026. Also printed-in-album (non-sticker) sections, variants, extras. The author states in a comment (23-04-2026): **"The album is in group order"**; the blog lists by prefix only for readability. | OK |
| `diamond` | https://www.diamondcardsonline.com/blog/2026-panini-fifa-world-cup-sticker-collection-checklist/ | All 980 codes with names, listed **in group order** (00, FWC 1–8, groups A–L, FWC 9–19), then repeated alphabetically. | OK |

Not used: laststicker (off limits by instruction, not contacted). cardboardconnection was not needed and not fetched. No source returned 403, a captcha or a bot wall; nothing was blocked.

### Independence warning (important)

The four name sources are **not four independent witnesses**:

- `scanini`, `checklistinsider` and `diamond` are **byte-identical on all 864 player names**, including unusual spellings (e.g. `Math Freese`, `Weston McKenny`, `Jon Arias`). They share one upstream data lineage (unknown which; possibly Panini's own digital data or one copying another).
- `cartophilic` is a separately compiled list (collector photos). It differs from the other three on 20 player names.
- `checklistinsider`, `cartophilic` and `diamond` all print Saudi Arabia 12 as `KAS 12`, which hints at some copying in that direction too.

Treat the data as **two lineages**: lineage A (`scanini`/`checklistinsider`/`diamond`) and lineage B (`cartophilic`). A row is independently confirmed only when both lineages agree.

## Album order and structure

Order used in `checklist.csv` = album order as given by `diamond` and confirmed in prose by `cartophilic` (author comment) and `scanini` (it says "host countries first: Mexico … then by World Cup group sequence", although its own team index is alphabetical):

1. `00` We Are Panini (1)
2. `FWC 1`–`FWC 5` FIFA World Cup 2026: emblem (2 halves), mascots, slogan, ball (5)
3. `FWC 6`–`FWC 8` Host Countries and Cities: Canada, Mexico, USA (3)
4. 48 teams, 20 each, in group order:
   A MEX RSA KOR CZE · B CAN BIH QAT SUI · C BRA MAR HAI SCO · D USA PAR AUS TUR · E GER CUW CIV ECU · F NED JPN SWE TUN · G BEL EGY IRN NZL · H ESP CPV KSA URU · I FRA SEN IRQ NOR · J ARG ALG AUT JOR · K POR COD UZB COL · L ENG CRO GHA PAN
5. `FWC 9`–`FWC 19` FIFA World Cup History: champion team photos (11). The other champions are printed in the album, not stickers.

Within each team: 1 = team logo/badge (foil), 2–12 players, 13 = team photo, 14–20 players (confirmed by panini structure text, scanini, all lists).

Caveat: the exact page position of the FWC sections relative to the teams comes from `diamond`'s order and `cartophilic`'s section order; it was not checked against a physical album or its page-1 index.

### Per-section counts

We Are Panini 1 · FIFA World Cup 2026 5 · Host Countries and Cities 3 · each of the 48 teams 20 (960) · FIFA World Cup History 11 · **Total 980** (matches the official total).

Kinds: player 864, badge 48, team 48, intro 9 (00 and FWC 1–8), history 11. Section names for teams are English names chosen for the CSV (not quoted from one source); special section names follow `cartophilic`/`checklistinsider` headings.

## Counts

- Rows: 980. Missing codes: 0. Rows with no name: 0.
- Rows with all 4 source keys (both lineages agree): 961.
- Rows with 3 source keys (lineage A only; lineage B differs): 19, listed below. Plus HAI 15, where the difference is only a trailing full stop (`Derrick Etienne Jr` vs `Jr.`) and is counted as agreement.
- Rows with only one source: 0.
- For `00`, `FWC`, team logo and team photo rows the agreement is on the concept (e.g. `Emblem` = `Team Logo`; `Official Emblem 1/2` = `Official Emblem 1`), since the sources word these differently.

## Disagreements (CSV uses the lineage A spelling; lineage B shown for the record)

| Code | CSV name (scanini, checklistinsider, diamond) | cartophilic |
| --- | --- | --- |
| CZE 18 | Vaclav Cerny | Vacilav Cerny |
| USA 2 | Math Freese | Matt Freese |
| USA 10 | Weston McKenny | Weston McKennie |
| USA 15 | Malik Tillman | Malim Tillman |
| TUR 6 | Caglar Soyuncu | Caglar Soyunku |
| TUR 15 | Irfan Can Kahveci | Irfan Can Kahvecu |
| CIV 17 | Simon Adingra | Simon Adringa |
| NED 5 | Jurrien Timber | Jurien Timber |
| NED 8 | Jeremie Frimpong | Jereme Frimpong |
| TUN 4 | Yan Valery | Van Valery |
| EGY 20 | Omar Marmoush | Omar Marsmoush |
| IRN 2 | Alireza Beiranvand | Alirez Beiranvand |
| SEN 2 | Edouard Mendy | Eduardo Mendy |
| ALG 16 | Said Benrahma | Said Benrhama |
| AUT 7 | Stefan Posch | Stefan Bosch |
| AUT 10 | Xaver Schlager | Xavier Schlager |
| JOR 15 | Musa Al-Taamari | Mousa Al-Taamari |
| COL 17 | Jon Arias | Jhon Arias |
| ENG 4 | Marc Guéhi | Maric Guéhi |

Most lineage B variants look like transcription typos. Three go the other way: `Math Freese`, `Weston McKenny`, `Jon Arias` in lineage A differ from the players' usual spellings (Matt Freese, Weston McKennie, Jhon Arias). They may be misprints on the stickers or errors in the shared upstream data. Not verified against physical stickers. Other names keep the source spelling, including accents as printed by lineage A (e.g. `Farés Chaibi`, `Houssem Aquar`). They were not corrected to their real-world spelling.

### Code anomalies

- **SUI 9 / SUI 20** (Granit Xhaka, Zeki Amdouni): `diamond` prints `SWI9`, `SWI20`; the others print `SUI`. The CSV uses `SUI`.
- **KSA 12** (Nasser Aldawsari): `checklistinsider`, `cartophilic` and `diamond` print `KAS 12`; `scanini` prints `KSA 12`. The CSV uses `KSA 12`. This could be a misprint on the real sticker or a copied typo. Check a physical sticker before relying on it.
- `cartophilic` numbering typos, corrected by position in its list: second `CUW-11` = CUW 12 (Leandro Bacuna); `POR-11` João Neves = POR 14.
- `cartophilic` reports a **KOR 9 Myung-jae Lee variant without a number** (seen in two videos). It is a variant/error, not an extra code, so it is not in the CSV.

## Outside the 980 (not in checklist.csv)

- **Extra Stickers**: 20 players, unnumbered, about 1 per 100 packets, in Purple (base), Bronze, Silver and Gold; no space in the album (panini, checklistinsider, cartophilic).
- **Coca-Cola stickers**: USA version `CC1`–`CC12` on bottle labels (checklistinsider, diamond; cartophilic lists regional versions). Checklistinsider says the album has room for them.
- **Update set**: 118 stickers, unnumbered in checklistinsider's list (single source, not checked).
- **Parallels** (borders, crumple, silver team tins, Swiss green, Braille edition, etc.) repeat the base codes and are not separate codes.
- **Printed-in-album sections** (cartophilic): other champions, the emblem and mascot histories, Road to 2026, and the Highlights From Qualifiers and Records pages (in some regions). These are illustrations, not stickers.

## Gaps

- No row rests on a single website, but the 19 rows above rest on lineage A alone (three sites, one data lineage). Both spellings are given for them.
- Album order rests on one explicit listing (`diamond`) plus two prose statements. No physical album or page-1 index was checked.
- Printed codes on real stickers (space vs no space, `KAS`/`SWI` anomalies) were not seen. Panini's official page uses `CAN 1` (with a space), which the CSV follows.
