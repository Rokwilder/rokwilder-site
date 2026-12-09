// Rebuild the Arizona hunt-card odds in arizona/data.js from AZGFD's official Bonus Point Reports:
// the 2026 elk and pronghorn draw (M26), the 2026 fall draw (F26) and the 2027 spring draw (S27).
// The report URLs are the ones listed in AZ_META.src (M26, F26, S27 "bp").
// Spring hunts are the 2027 spring booklet hunts, and the 2027 spring report uses the same hunt numbers,
// so each spring hunt is matched to its own hunt number (src = n).
//
// Method, in plain words (also stored in AZ_META.method):
//   For each hunt, each residency and each bonus point level, we take
//     permits AZGFD issued to that residency at that point level (Bonus + 1-2 Pass column)
//     divided by everyone of that residency at that point level who listed the hunt as 1st OR 2nd choice.
//   AZGFD hands out a hunt's permits to 1st- and 2nd-choice applicants in the same pass, so dividing by
//   1st-choice applicants alone can show more permits than applicants (over 100%). Counting both choices
//   keeps the number honest and on the safe side. The result is capped at 100%.
//   More points never hurt your odds in Arizona, so if a higher point level came out lower than the one
//   below it (small numbers), the two are averaged together, weighted by how many people applied, until
//   the odds never go down as points go up.
//   A point level nobody applied at gets the odds of the closest lower level that had applicants
//   (or the lowest level that had applicants, if none is lower). Above the highest level, the top odds carry up.
//   Arizona gives every application a random number, so a point level where nobody drew still
//   shows LONG SHOT (not zero) as long as that residency drew at least one permit in the hunt. If that
//   residency drew no permits at all in the hunt (closed, capped out, or nobody drew), zero stays zero.
//   Residents and nonresidents are figured separately from their own columns.
//   If nobody of a residency listed the hunt at all, that residency gets no odds for this hunt.
//   Only the verdict band is written to the public file (bandYes cutoffs), never the exact rate.
//
// Usage: node scripts/build-arizona-odds.mjs [--check]   (--check writes nothing, prints counts)
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync, existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import vm from 'node:vm';
import {bandYes} from './history/bands.mjs';

const root = new URL('..', import.meta.url).pathname;
const dataPath = join(root, 'arizona/data.js');
const CHECK = process.argv.includes('--check');
const src = readFileSync(dataPath, 'utf8');
const sb = {window: {}};
vm.createContext(sb);
vm.runInContext(src + '\nglobalThis.AH=AH; globalThis.AZ_META=AZ_META;', sb);
const AH = sb.AH;
const META = sb.AZ_META;
const MAXP = META.maxp;
const DRAWS = {M: 'M26', F: 'F26', S: 'S27'};
const DRAW_NAME = {M: "AZGFD's 2026 elk and pronghorn draw", F: "AZGFD's 2026 fall draw", S: "AZGFD's 2027 spring draw"};
// Official AZGFD 2027 spring draw reports (posted Nov. 30, 2026 on AZGFD's Bonus Point and Draw Reports page).
const S27_BASE = 'https://azgfd-live-portal-wordpress-pantheon.s3.us-west-2.amazonaws.com/wp-content/uploads/2026/11/';
META.src.S27 = {bp: S27_BASE + '30162710/2027-S-Bonus-Point-Report.pdf', bonus: S27_BASE + '30162725/2027-S-Bonus-Pass.pdf', p12: S27_BASE + '30162735/2027-S-1-2-Pass.pdf'};
// Spring applicant change, 2026 to 2027 spring draw: median per-hunt change in total 1st-choice applicants
// (Bonus Point Report, all point levels) over the 129 spring hunts matched to a 2026 hunt, -4.63%.
// Shown in the spring "Next draw" note. Turkey +4.7%, javelina -7.4%, all matched hunts together -1.5%.
META.grow = {...(META.grow || {}), S: -0.0463};

// Bonus Point Report row: hunt, points, then 15 numbers:
// 1st choice T R N, 2nd choice T R N, 1st+2nd T R N, permits bonus pass T R N, permits bonus + 1-2 pass T R N.
function parseReport(text) {
  const out = {};
  let rows = 0;
  for (const raw of text.split('\n')) {
    const t = raw.trim().split(/\s+/);
    if (t.length !== 17 || !/^\d{4}$/.test(t[0]) || !/^\d+\*?$/.test(t[1])) continue;
    const n = t.slice(2).map(x => Number(x.replace(/,/g, '')));
    if (n.some(x => !Number.isFinite(x))) continue;
    for (let i = 0; i < 15; i += 3) if (n[i] !== n[i + 1] + n[i + 2]) throw new Error(`total != R + NR on ${t[0]} pts ${t[1]}`);
    const p = Number(t[1].replace('*', ''));
    const hunt = (out[t[0]] ||= {});
    hunt[p] = {
      res: {first: n[1], second: n[4], listed: n[7], permits: n[13]},
      nonres: {first: n[2], second: n[5], listed: n[8], permits: n[14]}
    };
    rows++;
  }
  return {hunts: out, rows};
}

// Weighted pool-adjacent-violators: smallest change that makes the rates never go down as points go up.
function nondecreasing(levels) {
  const blocks = [];
  for (const L of levels) {
    blocks.push({sum: L.rate * L.w, w: L.w, pts: [L.p]});
    while (blocks.length > 1) {
      const b = blocks[blocks.length - 1], a = blocks[blocks.length - 2];
      if (a.sum / a.w <= b.sum / b.w) break;
      blocks.splice(-2, 2, {sum: a.sum + b.sum, w: a.w + b.w, pts: a.pts.concat(b.pts)});
    }
  }
  const fit = {};
  for (const b of blocks) for (const p of b.pts) fit[p] = b.sum / b.w;
  return fit;
}

export function oddsFor(rows, side) {
  const levels = Object.keys(rows).map(Number).sort((a, b) => a - b)
    .map(p => ({p, ...rows[p][side]}))
    .filter(L => L.listed > 0)
    .map(L => ({p: L.p, w: L.listed, rate: Math.min(1, L.permits / L.listed), raw: L}));
  if (!levels.length) return null;
  const fit = nondecreasing(levels);
  const anyDrew = levels.some(L => L.raw.permits > 0);
  if (anyDrew) for (const p in fit) if (fit[p] === 0) fit[p] = 0.01;
  const known = levels.map(L => L.p);
  const rates = [];
  for (let p = 0; p <= MAXP; p++) {
    let q = null;
    for (const k of known) if (k <= p) q = k;
    if (q == null) q = known[0];
    rates.push(fit[q]);
  }
  return {rates, levels, fit};
}

const dir = join(tmpdir(), 'az-odds');
mkdirSync(dir, {recursive: true});
const reports = {};
for (const [dr, key] of Object.entries(DRAWS)) {
  const url = META.src[key].bp;
  const pdf = join(dir, `${key}-bp.pdf`);
  if (!existsSync(pdf)) execFileSync('curl', ['-fsSL', '-A', 'Mozilla/5.0', '-o', pdf, url], {stdio: 'inherit'});
  const text = execFileSync('pdftotext', ['-layout', pdf, '-'], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
  if (!/Bonus Point Report/.test(text.slice(0, 400))) throw new Error(key + ' is not an AZGFD Bonus Point Report');
  reports[dr] = parseReport(text);
  console.log('report', key, 'hunts', Object.keys(reports[dr].hunts).length, 'rows', reports[dr].rows);
}

const stats = {hunts: 0, noReport: [], noSide: [], sameRN: 0};
for (const [k, h] of Object.entries(AH)) {
  if (h.dr === 'S' && reports.S.hunts[h.n]) { h.src = h.n; delete h.idm; if (!h.od) h.od = {}; }
  if (!h.od || !h.src) continue;
  delete h.why;
  const rows = reports[h.dr]?.hunts[h.src];
  if (!rows) { stats.noReport.push(k); continue; }
  stats.hunts++;
  const od = {};
  for (const side of ['res', 'nonres']) {
    const r = oddsFor(rows, side);
    if (!r) {
      stats.noSide.push(k + ':' + side);
      // Shown only when that residency has no odds (the card's v==null message).
      h.why = `No ${side === 'res' ? 'residents' : 'nonresidents'} applied for this hunt in ${DRAW_NAME[h.dr]}, so there's no draw record to base odds on.`;
      continue;
    }
    od[side] = {o: r.rates.map(bandYes)};
  }
  if (od.res && od.nonres && JSON.stringify(od.res.o) === JSON.stringify(od.nonres.o)) stats.sameRN++;
  h.od = od;
}
console.log('hunts rebuilt', stats.hunts, 'no report row', stats.noReport.length, stats.noReport.join(' '));
console.log('residency with nobody applying', stats.noSide.length, stats.noSide.join(' '));
console.log('res and nonres identical', stats.sameRN);

META.built = new Date().toISOString().slice(0, 10);
META.method = "Card odds are figured from AZGFD's Bonus Point Reports (2026 elk and pronghorn draw, 2026 fall draw, 2027 spring draw), residents and nonresidents separately: permits issued to that residency at that point level (Bonus + 1-2 Pass) divided by that residency's 1st- plus 2nd-choice applicants at that point level, capped at 100%, then smoothed so odds never go down as points go up. A point level where nobody drew shows LONG SHOT, not zero, when that residency drew at least one permit in the hunt. Script: scripts/build-arizona-odds.mjs.";

if (!CHECK) {
  const lines = src.split('\n');
  const head = lines[0];
  writeFileSync(dataPath, head + '\nconst AZ_META=' + JSON.stringify(META) + ';\nconst AH=' + JSON.stringify(AH) + ';\n');
  console.log('wrote', dataPath);
}
