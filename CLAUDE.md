# Claude Instructions — Wordly Scores

## Context

Arne and Harald play the public daily Wordle game. After each game they text each other their attempt count (not the word). This repo tracks their head-to-head results. A **season** is one calendar month.

## Players

- **Arne** — repo owner
- **Harald** — friend

## File structure

```
README.md              ← TOC, one row per season, latest first
data.json              ← source data for the web page (one entry per game)
index.html             ← GitHub Pages scoreboard (renders data.json, no build step)
advent.json            ← quiz questions for the December advent calendar
scores/
  YYYY-MM.md           ← one file per season
tools/
  scores.mjs           ← standings, clinch maths and consistency checks (Node, no dependencies)
  scores.test.mjs      ← its tests: node --test tools/scores.test.mjs
```

## The checker — run it before every results commit

`node tools/scores.mjs` validates `data.json` (5-letter words, repeated words,
duplicate or skipped dates, scores, shoutouts, resumes, quiz doors), checks
that every `scores/*.md` file and `README.md` agree with it line by line, and
prints the current standings with games left and clinch status. It must end
with `All checks passed.` before a results commit.

- `node tools/scores.mjs precheck "Jan 2" WORD 4 3` — vet a result before
  writing anything; `STOP` means ask Arne first.
- `node tools/scores.mjs expected` — prints the leader line, table row, stats
  block, README Latest and seasons row for the current season, ready to paste.

Never work out standings or clinch scenarios in prose — report what the script
prints. The `/log-result` skill (`.claude/skills/log-result/`) runs the whole
routine in this order.

The public page lives at https://aha43.github.io/aha-ha-wordly/ and renders
entirely from `data.json` (stats are computed in the browser). `index.html` is
static — never hand-edit scores into it.

The page also themes itself from the current date: a seasonal background wash
plus special days (Halloween, Christmas, New Year, Easter, 17. mai, St. Hans),
and a permanent marker on any game played on one of those days. Nothing to
maintain — append `?d=YYYY-MM-DD` to the URL to preview another day's theme.

December seasons also get a Christmas & New Year calendar (doors 1–31, still
called "advent" in file and section names) in the season card. A
door opens automatically once that day's game is in `data.json` — coloured by
the winner, showing the score, click for the shoutout. Nothing to maintain.

Each door can also hold a multiple-choice quiz question, read from `advent.json`
(keyed by season month, 31 entries, bilingual like shoutouts; `a` is the index
of the right option). A question becomes available on its date, and answers are
remembered per browser only (localStorage). The shared quiz standings come
from the season's `quiz` object in `data.json` — see *Logging an advent quiz
result*. `advent.json` is optional: a December without an entry just gets the
plain calendar.

## Logging a score

When Arne says something like *"June 3 — Arne 4, Harald 3"*:

0. `git pull` first — Arne logs scores from more than one machine.
1. Open the current month's file in `scores/`.
2. Append a row to the games table (see format below).
3. Update the leader line under the title (see format below).
3a. Refresh the shoutout line below the leader line (see format below).
4. Recompute the stats block at the bottom of that file.
5. Update the matching row in `README.md` (wins, ties, spread, champion).
6. Update the `## Latest` section in `README.md` (see format below).
7. Append the game to the current season's `games` array in `data.json`,
   including the fresh shoutout from step 3a as a bilingual `shout` object:

   ```json
   { "date": "Jun 3", "word": "CRANE", "a": 4, "h": 3,
     "shout": {
       "en": "English shoutout …",
       "no": "Norsk utrop …"
     } }
   ```

   Use `"X"` for a failed solve. Plain text shouts, no `> 📣 **Shoutout:**`
   prefix — the page adds that. The markdown file keeps only the English
   version; for `"no"`, write natural Norwegian (bokmål) and re-craft any
   wordplay so it lands in Norwegian — don't translate literally. The page
   has a 🇳🇴/🇬🇧 switch and computes all stats from this data, so no stat
   edits here. Shoutouts are per-game and permanent: the page shows the
   latest by default and lets visitors click any row to read that game's
   shoutout, so never rewrite older games' `shout` values.
8. Commit with a short message, e.g. `Add Jun 3 — Arne 4 Harald 3`.
9. `git push` — the public page is served by GitHub Pages, so an unpushed
   commit means neither Arne nor Harald sees the new score. Never stop at
   step 8.

When starting a new month, also add a new season object at the end of the
`seasons` array in `data.json` (`{ "month": "YYYY-MM", "title": "Month YYYY",
"resume": "", "games": [] }`).

## Logging an advent quiz result

In December Arne also reports how the advent-calendar quiz went, e.g.
*"luke 3: Arne riktig, Harald feil"*. Quiz results normally arrive **separately
from the Wordle score** and often late and in batches (*"luke 5–8: …"*) — never
wait for them or ask about them when logging a Wordle score, and log a whole
batch in one go.

0. `git pull` first.
1. Add the door to the December season's `quiz` object in `data.json`
   (`true` = right, `false` = wrong; key = door number 1–31). If only one
   player's result is known, log just that key (`{ "a": true }`) and fill in
   the other when it arrives — the page shows `–` for the missing one:

   ```json
   "quiz": {
     "1": { "a": false, "h": false },
     "3": { "a": true,  "h": false }
   }
   ```

   The page shows `quiz Arne N – Harald N` above the calendar, a collapsible
   door-by-door results table right under it, and each player's ✓/✗ inside
   the door's question (only after the visitor has answered).
2. In `scores/YYYY-12.md`, add or update the door's row in the `## Advent quiz`
   table at the bottom, kept in door order (`✓`/`✗`, `–` for not yet reported;
   category from that door's `cat` in `advent.json`:
   Geography, English football, Rock) and refresh the line above the table:
   `**[name] leads** — Arne A – Harald H after N doors`, or `**All square** — …`
   when level (N = doors with at least one result logged).
3. Commit (`Add quiz door 3 — Arne ✓ Harald ✗`, or `Add quiz doors 5–8` for a
   batch) and `git push`. If it does come with a Wordle score, one commit for
   both is fine.

The quiz is for fun: it never affects wins, spread, the champion or the README.

## Monthly file format

Filename: `scores/YYYY-MM.md`

```markdown
# Month YYYY

**Arne leads on wins** — 1–0 · 1 tie · spread +2

> 📣 **Shoutout:** Arne opens the month with a tidy CRANE in 3! 🎉

| Date | Word | Arne | Harald | Spread | Winner |
|------|------|:----:|:------:|:------:|--------|
| Jun 1 | CRANE | 3 | 5 | +2 | Arne |
| Jun 2 | LIGHT | 4 | 4 | 0 | Tie |

---

## Stats

| | Arne | Harald |
|---|:---:|:---:|
| **Wins** | 1 | 0 |
| **Ties** | — | 1 |
| **Avg attempts** | 3.5 | 4.5 |
| **Total attempts** | 7 | 9 |
| **Season spread** | +2 (Arne ahead) | |

> Spread per game = Harald − Arne attempts. Season spread = sum of all games.  
> Positive = Arne ahead, negative = Harald ahead. X (failed) counts as 7.
```

## Season leader line format

The first line under the season title shows who is leading at a glance. Refresh
it after every game:

```markdown
**Arne leads on wins** — 5–4 · 3 ties · spread +2
```

- Format: `**[leader] leads on [wins/spread]** — A–H · T ties · spread S`
  (where A–H is Arne wins–Harald wins, T is tie count, S is season spread)
- Leader logic (same as README Latest):
  - More wins → `**[name] leads on wins**`
  - Wins equal and spread ≠ 0 → `**[name] leads on spread**`
  - Wins and spread both equal → `**All square**` (drop the "leads on …" wording)
- Use `1 tie` (singular) when there is exactly one tie.

## Shoutout line format

A single rolling blockquote sits between the leader line and the games table.
Rewrite it fresh after every game — it's one line of fun, punchy commentary
about the latest result, not a running log.

```markdown
> 📣 **Shoutout:** Arne ends the drought — cracks the slippery VEVER in 5 while Harald whiffs. 🎉
```

- Keep it to one sentence (two short ones max), upbeat and playful.
- Riff on whatever's interesting that day: streaks (made or broken), blowouts,
  nail-biters, failed solves, comebacks, milestones, or a pun on the word.
- Name the word and reference the result so it stands on its own.

## Season resume (when a season ends)

When a month's final game is logged (or a finished season lacks one), write a
`resume` field on that season's object in `data.json`, as a bilingual object
(`{ "en": "…", "no": "…" }` — same translation rules as shoutouts). The page
shows it in a box **above the season title**, accented in the champion's
color. Unlike the shoutout it is permanent — written once when the season
ends, never rewritten. While a season is ongoing, `resume` is the empty
string `""`.

- 2–3 sentences telling the story of the month: who won and how, the shape of
  the race (wire-to-wire, comeback, nail-biter), and one or two standout stats
  (ties, spread, averages, failed solves, streaks).
- Tone: written for anybody's eyes — warm and readable, lighter on inside
  jokes and emoji than the shoutout. Plain text, no markdown.
- The final shoutout stays as-is alongside it; the two coexist.

## Spread definition

- **Per game:** `Harald_attempts − Arne_attempts`
  - Positive → Arne used fewer → Arne wins the game
  - Negative → Harald used fewer → Harald wins the game
  - Zero → Tie
- **Season spread:** sum of all per-game spreads
- Used for tiebreaking when wins are equal
- A zero season spread is written plainly as `0` — no `(Arne)`, `(Harald)` or
  `(level)` qualifier — in both the README table and the monthly stats block

## X (failed game)

A failed attempt (no solve) counts as **7** for all calculations.

## Word length — always 5

The answer is **always exactly 5 letters**. That is a constant of the game, not
a pattern to infer from the data.

If Arne reports a word of any other length it is a typo — almost always an
inflected form (`mørk` → `MØRKT`, `polske` → `POLSK`). Do **not** log it, and do
not guess the intended form: say the word isn't 5 letters and ask for the exact
answer before writing anything to any file.

A handful of early entries break this rule (`UKLART`, `STIGEN`, `ORAL`, `?`).
They are known mistakes, deliberately left in place — never cite them as
precedent for accepting a non-5-letter word.

## Starting a new month

When the first score of a new month is logged:

1. Create `scores/YYYY-MM.md` from the template above (empty table, zeroed stats).
2. Add a new row at the **top** of the seasons table in `README.md` (latest first).

## README seasons table format

```markdown
| Season | Arne wins | Harald wins | Ties | Season spread | Champion |
|--------|:---------:|:-----------:|:----:|:-------------:|----------|
| [June 2026](scores/2026-06.md) | 1 | 0 | 1 | +2 (Arne) | ongoing |
```

Champion column, in order:

- `ongoing` while the season is still up for grabs
- `Name (clinched)` once the season is mathematically decided but games remain —
  i.e. `leader wins > other wins + games left` (games left = days in the month
  minus games logged). Only a **wins** lead can clinch early; spread can swing
  ±6 in a single game, so never call it on spread before the month is over.
- winner's name (or `Tie`) when the month ends

The public page applies the same rule — it shows a 👑 over the champion from the
moment they clinch — so keep this column in step with it.

## README Latest section format

Always replace the two lines under `## Latest` with fresh values after each game:

```markdown
## Latest

**Mon DD · WORD** — [winner] N, [loser] N → [winner] wins  (or "Tie" for equal attempts)

**Month YYYY:** Arne W – Harald W (T ties) · Spread S · [leader] ahead on [wins/spread]
```

Leader line logic:
- If one player has more wins: "[name] ahead on wins"
- If wins are equal and spread ≠ 0: "[name] ahead on spread"
- If wins and spread are both equal: "All square"
