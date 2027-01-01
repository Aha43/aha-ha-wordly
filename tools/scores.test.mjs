// Run with: node --test tools/scores.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  standing, statsFor, leaderLine, readmeRow, latestLines, gameRow, statsRows, championCell,
  quizSummary, validateData, precheck, checkRepo, fmtSpread,
} from "./scores.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(readFileSync(resolve(root, "data.json"), "utf8"));
const december = data.seasons.find(s => s.month === "2026-12");
const upTo = (season, n) => ({ ...season, resume: "", games: season.games.slice(0, n) });
const g = (day, a, h, word = "ABCDE") => ({ date: `Jun ${day}`, word, a, h, shout: { en: "x", no: "x" } });
const june = games => ({ month: "2026-06", title: "June 2026", resume: "", games });
const wins = (nA, nH, nT = 0) => [
  ...Array.from({ length: nA }, () => [3, 4]), ...Array.from({ length: nH }, () => [4, 3]),
  ...Array.from({ length: nT }, () => [4, 4]),
].map(([a, h], i) => g(i + 1, a, h));

test("December 2026: not clinched after Dec 21, clinched on Dec 22", () => {
  const before = standing(upTo(december, 21));
  assert.deepEqual([before.aw, before.hw, before.ties, before.left], [11, 2, 8, 10]);
  assert.equal(before.clinched, false);
  assert.equal(before.winsToClinch.a, 1);
  assert.equal(before.winsToClinch.h, null);
  assert.equal(championCell(before), "ongoing");

  const after = standing(upTo(december, 22));
  assert.deepEqual([after.aw, after.hw, after.left], [12, 2, 9]);
  assert.equal(after.clinched, true);
  assert.equal(championCell(after), "Arne (clinched)");
});

test("December 2026: final standings", () => {
  const st = standing(december);
  assert.deepEqual([st.aw, st.hw, st.ties, st.spread, st.left], [15, 4, 12, 12, 0]);
  assert.equal(st.over, true);
  assert.equal(st.clinched, false);
  assert.equal(championCell(st), "Arne");
  assert.equal(readmeRow(december), "| [December 2026](scores/2026-12.md) | 15 | 4 | 12 | +12 (Arne) | Arne |");
  assert.equal(leaderLine(st), "**Arne leads on wins** \u2014 15\u20134 \u00b7 12 ties \u00b7 spread +12");
});

test("clinch needs a lead strictly greater than the games left", () => {
  // 30-day month. 16 wins v 0 with 14 left: 16 > 14 -> clinched.
  assert.equal(standing(june(wins(16, 0))).clinched, true);
  // 15 v 0 with 15 left: 15 > 15 is false -> still open (a 15-15 finish goes to spread).
  const level = standing(june(wins(15, 0)));
  assert.equal(level.clinched, false);
  assert.equal(level.winsToClinch.a, 1);
  assert.equal(level.winsToClinch.h, null);
  // Ties use up games: 8 v 5 with 12 ties, 5 left -> 8 > 10 false; 2 more wins does it.
  const st = standing(june(wins(8, 5, 12)));
  assert.equal(st.left, 5);
  assert.equal(st.clinched, false);
  assert.equal(st.winsToClinch.a, 2); // 10 > 5 + 3
  assert.equal(st.winsToClinch.h, null); // needs all 5: 10 > 8 + 0, i.e. only on the last day
});

test("a spread lead never clinches early, but decides a finished month", () => {
  const games = wins(1, 1, 27).concat([g(30, 1, "X")]);
  games[0] = g(1, 3, 4); games[1] = g(2, 4, 3);
  const open = standing(june(games.slice(0, 29)));
  assert.equal(open.champion, null);
  const done = standing(june(games));
  assert.equal(done.over, true);
  assert.deepEqual([done.aw, done.hw], [2, 1]);
  const level = standing(june(wins(2, 2, 26).map((x, i) => (i === 0 ? g(1, 1, 6) : x))));
  assert.equal(level.champion, "a"); // wins 2-2, spread +4
  assert.equal(standing(june(wins(0, 0, 30))).champion, "tie");
  assert.equal(championCell(standing(june(wins(0, 0, 30)))), "Tie");
});

test("X counts as 7", () => {
  const s = statsFor([g(1, "X", 6), g(2, 2, "X")]);
  assert.deepEqual([s.aw, s.hw, s.spread, s.at, s.ht], [1, 1, 4, 9, 13]);
  assert.equal(gameRow(g(1, "X", 6, "RUMPE")), "| Jun 1 | RUMPE | X | 6 | \u22121 | Harald |");
});

test("derived lines: ties, all square, singular tie, zero spread", () => {
  const s = statsFor([g(1, 3, 4), g(2, 4, 3), g(3, 4, 4)]);
  assert.equal(leaderLine(s), "**All square** \u2014 1\u20131 \u00b7 1 tie \u00b7 spread 0");
  assert.equal(fmtSpread(0), "0");
  assert.equal(statsRows(s).at(-1), "| **Season spread** | 0 | |");
  const season = june([g(1, 3, 4), g(2, 4, 3), g(3, 4, 4, "KJEKT")]);
  assert.deepEqual(latestLines(season), [
    "**Jun 3 \u00b7 KJEKT** \u2014 Arne 4, Harald 4 \u2192 Tie",
    "**June 2026:** Arne 1 \u2013 Harald 1 (1 tie) \u00b7 Spread 0 \u00b7 All square",
  ]);
  assert.equal(readmeRow(season), "| [June 2026](scores/2026-06.md) | 1 | 1 | 1 | 0 | ongoing |");
  const spreadLead = statsFor([g(1, 3, 5), g(2, 4, 3)]);
  assert.equal(leaderLine(spreadLead), "**Arne leads on spread** \u2014 1\u20131 \u00b7 0 ties \u00b7 spread +1");
  assert.equal(latestLines(june([g(1, 4, 3, "DØREN")]))[0], "**Jun 1 \u00b7 DØREN** \u2014 Harald 3, Arne 4 \u2192 Harald wins");
});

test("quiz summary counts doors with any result", () => {
  const q = quizSummary({ 1: { a: false, h: false }, 3: { a: true, h: false }, 2: { a: true } });
  assert.deepEqual(q.doors, [1, 2, 3]);
  assert.equal(q.line, "**Arne leads** \u2014 Arne 2 \u2013 Harald 0 after 3 doors");
  assert.equal(quizSummary(december.quiz).line, "**Harald leads** \u2014 Arne 16 \u2013 Harald 22 after 31 doors");
});

test("validation catches the slips that have actually happened", () => {
  const today = "2026-06-30";
  const bad = games => validateData({ seasons: [june(games)] }, { today }).errors.join("\n");
  assert.match(bad([g(1, 3, 4, "KROPP"), g(2, 3, 4, "KROPP")]), /KROPP was already used on Jun 1 2026/);
  assert.match(bad([g(1, 3, 4, "MØRK")]), /not 5 upper-case letters/);
  assert.match(bad([g(1, 3, 4, "crane")]), /not 5 upper-case letters/);
  assert.match(bad([g(1, 3, 4), g(1, 3, 4, "BCDEF")]), /date logged twice/);
  assert.match(bad([g(1, 3, 7)]), /Harald's score 7 must be/);
  assert.match(bad([{ ...g(1, 3, 4), shout: { en: "only english" } }]), /shout must be/);
  assert.match(validateData({ seasons: [june([g(1, 3, 4)])] }, { today: "2026-05-31" }).errors.join(), /in the future/);
  assert.equal(bad([g(1, 3, 4, "ÅPNET"), g(2, "X", 6, "BCDEF")]), "");
});

test("precheck vets a result against the real data before anything is written", () => {
  const next = { date: "Jan 2", word: "zzzzz", a: 4, h: 3 };
  assert.deepEqual(precheck(data, next, { today: "2027-01-31" }).filter(p => !/no game logged/.test(p)), []);
  assert.match(precheck(data, { ...next, word: "kropp" }, { today: "2027-01-31" }).join(), /KROPP was already used on Dec 26 2026/);
  assert.match(precheck(data, { ...next, date: "Feb 1" }, { today: "2027-02-01" }).join(), /start the new season first/);
});

test("the repo as committed is consistent", () => {
  const { errors } = checkRepo(root);
  assert.deepEqual(errors, []);
});
