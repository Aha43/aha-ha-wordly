#!/usr/bin/env node
// Standings, clinch maths and consistency checks for the Wordly scores.
// data.json is the source of truth; everything else is derived from it here,
// so nothing has to be worked out by hand (or in prose).
//
//   node tools/scores.mjs                       check everything + print standings
//   node tools/scores.mjs precheck "Jan 2" WORD 4 3   vet a result before logging it
//   node tools/scores.mjs expected              print the derived lines for the current season
//
// No dependencies. Tests: node --test tools/scores.test.mjs

import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const NAMES = { a: "Arne", h: "Harald" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July",
  "August", "September", "October", "November", "December"];
const MINUS = "\u2212"; // the files use a real minus sign, not a hyphen

// Known mistakes deliberately left in place (see CLAUDE.md, "Word length").
// Never extend this list to make a new entry pass.
const LEGACY_WORDS = new Set(["2026-06|UKLART", "2026-07|?", "2026-08|STIGEN", "2026-08|ORAL"]);
// Shoutouts only became per-game data partway through July 2026.
const SHOUTS_REQUIRED_FROM = "2026-08";
// A word the game really did use twice goes here as "WORD" once Arne confirms it.
const CONFIRMED_REPEATS = new Set([]);

export const QUIZ_CATEGORIES = { geo: "Geography", fotball: "English football", rock: "Rock" };

// ---------- maths ----------

export const val = x => (x === "X" ? 7 : x);

export function statsFor(games) {
  const s = { n: games.length, aw: 0, hw: 0, ties: 0, spread: 0, at: 0, ht: 0 };
  for (const g of games) {
    const a = val(g.a), h = val(g.h);
    s.at += a; s.ht += h; s.spread += h - a;
    if (a < h) s.aw++; else if (h < a) s.hw++; else s.ties++;
  }
  return s;
}

export function daysInMonth(month) {
  const [y, m] = String(month).split("-").map(Number);
  return y && m ? new Date(y, m, 0).getDate() : 0;
}

/**
 * Where a season stands. Mirrors crownInfo() in index.html:
 * mid-season only a wins lead can clinch — leader wins > other wins + games left.
 * At month end: more wins, then spread, else a tie.
 */
export function standing(season) {
  const s = statsFor(season.games);
  const total = daysInMonth(season.month);
  const left = Math.max(0, total - s.n);
  const over = total ? left === 0 : !!season.resume;
  let champion = null, clinched = false;
  if (over) {
    champion = s.aw !== s.hw ? (s.aw > s.hw ? "a" : "h")
      : s.spread !== 0 ? (s.spread > 0 ? "a" : "h") : "tie";
  } else if (s.aw > s.hw + left) { champion = "a"; clinched = true; }
  else if (s.hw > s.aw + left) { champion = "h"; clinched = true; }

  // Fewest further wins that lock the season up early: after k wins in the next
  // k games, mine + k > theirs + (left - k). null = cannot be settled before the last day.
  const toClinch = (mine, theirs) => {
    if (over || champion) return null;
    const k = Math.max(0, Math.floor((theirs + left - mine) / 2) + 1);
    return k < left ? k : null; // k === left is just winning on the last day
  };
  return {
    ...s, total, left, over, champion, clinched,
    winsToClinch: { a: toClinch(s.aw, s.hw), h: toClinch(s.hw, s.aw) },
  };
}

// ---------- derived text ----------

export const fmtSpread = n => (n > 0 ? "+" + n : n < 0 ? MINUS + Math.abs(n) : "0");
const tiesText = n => `${n} ${n === 1 ? "tie" : "ties"}`;
const leaderOf = s => (s.aw !== s.hw ? [s.aw > s.hw ? "a" : "h", "wins"]
  : s.spread !== 0 ? [s.spread > 0 ? "a" : "h", "spread"] : null);

export function leaderLine(s) {
  const l = leaderOf(s);
  const head = l ? `**${NAMES[l[0]]} leads on ${l[1]}**` : "**All square**";
  return `${head} \u2014 ${s.aw}\u2013${s.hw} \u00b7 ${tiesText(s.ties)} \u00b7 spread ${fmtSpread(s.spread)}`;
}

export function gameRow(g) {
  const sp = val(g.h) - val(g.a);
  const winner = sp > 0 ? "Arne" : sp < 0 ? "Harald" : "Tie";
  return `| ${g.date} | ${g.word} | ${g.a} | ${g.h} | ${fmtSpread(sp)} | ${winner} |`;
}

export function statsRows(s) {
  const avg = t => (s.n ? (t / s.n).toFixed(1) : "\u2014");
  const ahead = s.spread > 0 ? " (Arne ahead)" : s.spread < 0 ? " (Harald ahead)" : "";
  return [
    `| **Wins** | ${s.aw} | ${s.hw} |`,
    `| **Ties** | \u2014 | ${s.ties} |`,
    `| **Avg attempts** | ${avg(s.at)} | ${avg(s.ht)} |`,
    `| **Total attempts** | ${s.at} | ${s.ht} |`,
    `| **Season spread** | ${fmtSpread(s.spread)}${ahead} | |`,
  ];
}

export function championCell(st) {
  if (!st.champion) return "ongoing";
  if (st.champion === "tie") return "Tie";
  return NAMES[st.champion] + (st.clinched ? " (clinched)" : "");
}

export function readmeRow(season) {
  const st = standing(season);
  const who = st.spread > 0 ? " (Arne)" : st.spread < 0 ? " (Harald)" : "";
  return `| [${season.title}](scores/${season.month}.md) | ${st.aw} | ${st.hw} | ${st.ties} | ${fmtSpread(st.spread)}${who} | ${championCell(st)} |`;
}

export function latestLines(season) {
  const g = season.games.at(-1), s = statsFor(season.games);
  const a = val(g.a), h = val(g.h);
  const result = a === h ? `Arne ${g.a}, Harald ${g.h} \u2192 Tie`
    : a < h ? `Arne ${g.a}, Harald ${g.h} \u2192 Arne wins`
    : `Harald ${g.h}, Arne ${g.a} \u2192 Harald wins`;
  const l = leaderOf(s);
  const lead = l ? `${NAMES[l[0]]} ahead on ${l[1]}` : "All square";
  return [
    `**${g.date} \u00b7 ${g.word}** \u2014 ${result}`,
    `**${season.title}:** Arne ${s.aw} \u2013 Harald ${s.hw} (${tiesText(s.ties)}) \u00b7 Spread ${fmtSpread(s.spread)} \u00b7 ${lead}`,
  ];
}

export function quizSummary(quiz) {
  const doors = Object.keys(quiz).map(Number).sort((x, y) => x - y);
  const count = k => doors.filter(d => quiz[d][k] === true).length;
  const a = count("a"), h = count("h");
  const head = a === h ? "**All square**" : `**${a > h ? "Arne" : "Harald"} leads**`;
  return { doors, a, h, line: `${head} \u2014 Arne ${a} \u2013 Harald ${h} after ${doors.length} ${doors.length === 1 ? "door" : "doors"}` };
}

const mark = v => (v === true ? "\u2713" : v === false ? "\u2717" : "\u2013");
export const quizRow = (door, result, category) =>
  `| ${door} | ${category} | ${mark(result.a)} | ${mark(result.h)} |`;

// ---------- validation of data.json ----------

const WORD_RE = /^[A-Z\u00c6\u00d8\u00c5]{5}$/;
const okScore = x => x === "X" || (Number.isInteger(x) && x >= 1 && x <= 6);
const okShout = x => x && typeof x === "object" && ["en", "no"].every(k => typeof x[k] === "string" && x[k].trim());
const abbr = month => MONTHS[Number(month.slice(5)) - 1].slice(0, 3);
const isoDay = (month, day) => `${month}-${String(day).padStart(2, "0")}`;

/** Where a word has been used before, as "Mon D YYYY" strings. */
export function wordUses(data, word) {
  const w = String(word).toUpperCase(), out = [];
  for (const s of data.seasons) for (const g of s.games)
    if (g.word === w) out.push(`${g.date} ${s.month.slice(0, 4)}`);
  return out;
}

export function validateData(data, { today = new Date().toLocaleDateString("sv") } = {}) {
  const errors = [], warnings = [];
  const seen = new Map();
  let prevMonth = "";
  data.seasons.forEach((s, si) => {
    const where = s.month;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(s.month)) { errors.push(`${where}: bad season month`); return; }
    if (s.month <= prevMonth) errors.push(`${where}: seasons out of order or duplicated`);
    prevMonth = s.month;
    const title = `${MONTHS[Number(s.month.slice(5)) - 1]} ${s.month.slice(0, 4)}`;
    if (s.title !== title) errors.push(`${where}: title "${s.title}" should be "${title}"`);

    const total = daysInMonth(s.month);
    let prevDay = 0;
    for (const g of s.games) {
      const at = `${where} ${g.date}`;
      const m = /^([A-Z][a-z]{2}) (\d{1,2})$/.exec(g.date || "");
      if (!m || m[1] !== abbr(s.month) || +m[2] < 1 || +m[2] > total) {
        errors.push(`${at}: date should look like "${abbr(s.month)} D" within the month`);
      } else {
        const day = +m[2];
        if (day === prevDay) errors.push(`${at}: date logged twice`);
        else if (day < prevDay) errors.push(`${at}: games out of date order`);
        else if (day > prevDay + 1) warnings.push(`${at}: no game logged for ${abbr(s.month)} ${prevDay + 1}${day > prevDay + 2 ? `\u2013${day - 1}` : ""}`);
        if (isoDay(s.month, day) > today) errors.push(`${at}: date is in the future (today is ${today})`);
        prevDay = Math.max(prevDay, day);
      }
      if (!WORD_RE.test(g.word || "") && !LEGACY_WORDS.has(`${s.month}|${g.word}`))
        errors.push(`${at}: word "${g.word}" is not 5 upper-case letters \u2014 ask for the exact answer`);
      if (g.word !== "?") {
        if (seen.has(g.word) && !CONFIRMED_REPEATS.has(g.word))
          errors.push(`${at}: word ${g.word} was already used on ${seen.get(g.word)} \u2014 check with Arne`);
        seen.set(g.word, `${g.date} ${s.month.slice(0, 4)}`);
      }
      for (const k of ["a", "h"])
        if (!okScore(g[k])) errors.push(`${at}: ${NAMES[k]}'s score ${JSON.stringify(g[k])} must be 1\u20136 or "X"`);
      if (g.shout !== undefined ? !okShout(g.shout) : s.month >= SHOUTS_REQUIRED_FROM)
        errors.push(`${at}: shout must be { "en": \u2026, "no": \u2026 }`);
    }

    const st = standing(s);
    const last = si === data.seasons.length - 1;
    if (st.over && !okShout(s.resume)) errors.push(`${where}: season is finished but has no bilingual resume`);
    if (!st.over && s.resume !== "") errors.push(`${where}: resume must stay "" while the season is ongoing`);
    if (!st.over && !last) warnings.push(`${where}: season has ${st.left} game(s) missing but a newer season exists`);

    if (s.quiz !== undefined) {
      if (s.month.slice(5) !== "12") errors.push(`${where}: quiz only belongs on a December season`);
      for (const [door, r] of Object.entries(s.quiz)) {
        if (!/^([1-9]|[12]\d|3[01])$/.test(door)) errors.push(`${where} quiz: door "${door}" is not 1\u201331`);
        const keys = Object.keys(r || {});
        if (!keys.length || keys.some(k => !(k in NAMES) || typeof r[k] !== "boolean"))
          errors.push(`${where} quiz door ${door}: expected { "a": true|false, "h": true|false }`);
      }
    }
  });
  return { errors, warnings };
}

/** Vet a result before anything is written. Returns problems; empty = fine to log. */
export function precheck(data, { date, word, a, h }, opts = {}) {
  const season = data.seasons.at(-1);
  const trial = structuredClone(data);
  const problems = [];
  const m = /^([A-Z][a-z]{2}) (\d{1,2})$/.exec(date);
  if (m && m[1] !== abbr(season.month))
    problems.push(`${date} is not in ${season.title} \u2014 start the new season first (see CLAUDE.md, "Starting a new month")`);
  trial.seasons.at(-1).games.push({ date, word: String(word).toUpperCase(), a, h, shout: { en: "-", no: "-" } });
  const { errors, warnings } = validateData(trial, opts);
  const tag = `${season.month} ${date}:`;
  problems.push(...errors.filter(e => e.startsWith(tag)), ...warnings.filter(w => w.startsWith(tag)));
  return problems;
}

// ---------- cross-check of the derived files ----------

function compare(errors, file, what, actual, expected) {
  if (actual !== expected)
    errors.push(`${file}: ${what}\n      found:    ${actual ?? "(missing)"}\n      expected: ${expected}`);
}

export function checkSeasonFile(season, md, advent, file = `scores/${season.month}.md`) {
  const errors = [];
  const lines = md.split("\n");
  const st = statsFor(season.games);
  compare(errors, file, "title", lines[0], `# ${season.title}`);
  if (season.games.length) compare(errors, file, "leader line", lines[2], leaderLine(st));
  const shout = season.games.at(-1)?.shout;
  if (shout) compare(errors, file, "shoutout line", lines.find(l => l.startsWith("> \ud83d\udce3")), `> \ud83d\udce3 **Shoutout:** ${shout.en}`);

  const head = lines.findIndex(l => l.startsWith("|------|"));
  const rows = [];
  for (let i = head + 1; head >= 0 && lines[i]?.startsWith("|"); i++) rows.push(lines[i]);
  const want = season.games.map(gameRow);
  for (let i = 0; i < Math.max(rows.length, want.length); i++)
    if (rows[i] !== want[i]) compare(errors, file, `games table row ${i + 1}`, rows[i], want[i] ?? "(no such game in data.json)");

  for (const row of statsRows(st)) {
    const label = row.split("|")[1];
    compare(errors, file, `stats${label}`, lines.find(l => l.split("|")[1] === label && l.startsWith("| **")), row);
  }

  if (season.quiz && Object.keys(season.quiz).length) {
    const q = quizSummary(season.quiz);
    const at = lines.indexOf("## Advent quiz");
    if (at < 0) errors.push(`${file}: missing "## Advent quiz" section`);
    else {
      compare(errors, file, "quiz leader line", lines[at + 2], q.line);
      const qhead = lines.findIndex((l, i) => i > at && l.startsWith("|:----:|"));
      const qrows = [];
      for (let i = qhead + 1; qhead >= 0 && lines[i]?.startsWith("|"); i++) qrows.push(lines[i]);
      const cats = advent?.[season.month] || [];
      const qwant = q.doors.map(d => quizRow(d, season.quiz[d], QUIZ_CATEGORIES[cats[d - 1]?.cat] ?? `(unknown category "${cats[d - 1]?.cat}")`));
      for (let i = 0; i < Math.max(qrows.length, qwant.length); i++)
        if (qrows[i] !== qwant[i]) compare(errors, file, `quiz table row ${i + 1}`, qrows[i], qwant[i] ?? "(no such door in data.json)");
    }
  }
  return errors;
}

export function checkReadme(data, readme) {
  const errors = [];
  const lines = readme.split("\n");
  for (const s of data.seasons) {
    const link = `| [${s.title}](scores/${s.month}.md) |`;
    compare(errors, "README.md", `seasons row for ${s.title}`, lines.find(l => l.startsWith(link)), readmeRow(s));
  }
  const order = lines.filter(l => /^\| \[.*\]\(scores\/\d{4}-\d{2}\.md\)/.test(l)).map(l => /scores\/(\d{4}-\d{2})/.exec(l)[1]);
  if (order.join() !== [...order].sort().reverse().join()) errors.push("README.md: seasons table is not latest-first");
  const current = data.seasons.findLast(s => s.games.length);
  if (current) {
    const at = lines.indexOf("## Latest");
    const found = lines.slice(at + 1).filter(l => l.startsWith("**")).slice(0, 2);
    latestLines(current).forEach((want, i) => compare(errors, "README.md", `Latest line ${i + 1}`, at < 0 ? undefined : found[i], want));
  }
  return errors;
}

export function checkRepo(root, opts) {
  const read = f => readFileSync(join(root, f), "utf8");
  const data = JSON.parse(read("data.json"));
  const advent = existsSync(join(root, "advent.json")) ? JSON.parse(read("advent.json")) : {};
  const { errors, warnings } = validateData(data, opts);
  for (const s of data.seasons) {
    const f = `scores/${s.month}.md`;
    if (!existsSync(join(root, f))) errors.push(`${f}: file is missing`);
    else errors.push(...checkSeasonFile(s, read(f), advent));
  }
  errors.push(...checkReadme(data, read("README.md")));
  return { data, advent, errors, warnings };
}

// ---------- reports ----------

export function standingsReport(season) {
  const st = standing(season);
  const out = [`${season.title} \u2014 ${st.n} of ${st.total} games played, ${st.left} left`,
    `  Arne ${st.aw} \u2013 Harald ${st.hw} \u00b7 ${tiesText(st.ties)} \u00b7 spread ${fmtSpread(st.spread)}`];
  if (st.over) out.push(`  Final: ${st.champion === "tie" ? "season tied" : NAMES[st.champion] + " is champion"}`);
  else if (st.clinched) out.push(`  CLINCHED: ${NAMES[st.champion]} (${Math.max(st.aw, st.hw)} wins > ${Math.min(st.aw, st.hw)} + ${st.left} left)`);
  else {
    out.push("  Not clinched.");
    for (const k of ["a", "h"]) {
      const n = st.winsToClinch[k];
      out.push(n === null
        ? `  ${NAMES[k]} cannot clinch before the last day.`
        : `  ${NAMES[k]} clinches by winning the next ${n} game${n === 1 ? "" : "s"} in a row (earliest possible).`);
    }
  }
  return out.join("\n");
}

export function expectedReport(season) {
  const st = statsFor(season.games);
  return [
    `scores/${season.month}.md`, "  leader line:", `    ${leaderLine(st)}`,
    "  new table row:", `    ${gameRow(season.games.at(-1))}`,
    "  stats block:", ...statsRows(st).map(r => "    " + r),
    "README.md", "  Latest:", ...latestLines(season).map(r => "    " + r),
    "  seasons row:", `    ${readmeRow(season)}`,
  ].join("\n");
}

// ---------- command line ----------

function main(argv) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const [cmd = "check", ...rest] = argv;
  const data = JSON.parse(readFileSync(join(root, "data.json"), "utf8"));

  if (cmd === "precheck") {
    const [date, word, a, h] = rest;
    if (rest.length !== 4) { console.error('usage: scores.mjs precheck "Jan 2" WORD <arne> <harald>'); return 2; }
    const num = x => (/^x$/i.test(x) ? "X" : Number(x));
    const problems = precheck(data, { date, word, a: num(a), h: num(h) });
    if (problems.length) { console.log("STOP \u2014 ask before logging:\n" + problems.map(p => "  - " + p).join("\n")); return 1; }
    console.log(`OK to log ${date} ${word.toUpperCase()} \u2014 Arne ${a}, Harald ${h}`);
    return 0;
  }
  if (cmd === "expected") {
    const season = data.seasons.findLast(s => s.games.length);
    console.log(expectedReport(season) + "\n\n" + standingsReport(season));
    return 0;
  }
  if (cmd !== "check") { console.error(`unknown command "${cmd}" (check | precheck | expected)`); return 2; }

  const { errors, warnings } = checkRepo(root);
  for (const w of warnings) console.log("warning: " + w);
  for (const e of errors) console.log("ERROR: " + e);
  console.log((errors.length ? `\n${errors.length} problem(s) \u2014 fix before committing.` : "All checks passed.") + "\n");
  console.log(standingsReport(data.seasons.findLast(s => s.games.length) ?? data.seasons.at(-1)));
  return errors.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
