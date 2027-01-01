---
name: log-result
description: Log a daily Wordle result (and/or December quiz doors) for Arne vs Harald, validated by tools/scores.mjs, then commit and push. Use when Arne reports a score such as "Jan 2 — LYSET, Arne 4, Harald 3".
---

Log this result: $ARGUMENTS

CLAUDE.md defines every file format and the shoutout/resume rules. This skill
fixes the order of work and makes `tools/scores.mjs` do all the arithmetic.
Never work out standings, spread, games left or clinch status yourself —
quote the script.

1. `git pull`.
2. Vet the result before touching any file:

   ```
   node tools/scores.mjs precheck "Jan 2" LYSET 4 3
   ```

   (date as `Mon D`, the word, Arne's score, Harald's score; `X` for a failed
   solve.) If it prints `STOP`, do not log anything: tell Arne what it found
   (word not 5 letters, word already used, date already logged, skipped day,
   date in the future) and ask. A missing word or a missing player's score is
   also a reason to ask. If the date belongs to a new month, follow "Starting
   a new month" in CLAUDE.md first, then run the precheck again.
3. Append the game to the current season in `data.json`, with a fresh
   bilingual `shout`.
4. Get the derived lines from the script instead of computing them:

   ```
   node tools/scores.mjs expected
   ```

   Copy them into `scores/YYYY-MM.md` (leader line, new table row, stats
   block, plus the English shoutout line) and `README.md` (Latest, seasons
   row).
5. Quiz doors, if reported (December only): follow "Logging an advent quiz
   result" in CLAUDE.md. Category names are exactly `Geography`,
   `English football`, `Rock`.
6. If this was the month's last game, write the season `resume`.
7. Run the full check. It must end with `All checks passed.`:

   ```
   node tools/scores.mjs
   ```

   Fix whatever it reports and rerun. Do not commit while it fails, and do
   not edit the script or its allow-lists to make a result pass unless Arne
   has confirmed the oddity is real.
8. Commit (`Add Jan 2 — Arne 4 Harald 3`) and `git push`.
9. Reply with the result and the standings block the check printed. Mention
   clinching only in the script's words: `CLINCHED` means decided; otherwise
   say it is not clinched and, if relevant, quote the "clinches by winning
   the next N games" line.
