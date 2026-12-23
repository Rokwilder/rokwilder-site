// Nebraska public file: bands only, residency rules, and no raw draw counts.
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import vm from 'node:vm';

const root = new URL('..', import.meta.url).pathname;
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const sandbox = {window: {}};
vm.createContext(sandbox);
vm.runInContext(readFileSync(join(root, 'nebraska/data.js'), 'utf8') + '\nglobalThis.EH=EH; globalThis.NE_META=NE_META;', sandbox);
const {EH, NE_META} = sandbox;
const pub = readFileSync(join(root, 'nebraska/data.js'), 'utf8');
const find = readFileSync(join(root, 'nebraska/find.js'), 'utf8');
const html = readFileSync(join(root, 'nebraska/find.html'), 'utf8');
const hunts = Object.values(EH);

ok(hunts.length === 93, '93 draw hunts');
ok(hunts.filter(h => h.sp === 'deer').length === 14, '14 deer draw hunts');
ok(hunts.filter(h => h.sp === 'deer' && h.live === 'res').length === 2, '2 resident deer draws');
ok(hunts.filter(h => h.sp === 'deer' && h.live === 'nr').length === 12, '12 nonresident deer draws');
ok(hunts.filter(h => h.sp === 'pronghorn').length === 13, '13 pronghorn draw hunts');
ok(hunts.filter(h => h.sp === 'pronghorn' && h.live === 'nr').length === 1 && hunts.some(h => h.sp === 'pronghorn' && h.live === 'nr' && h.wpn === 'bow'), 'nonresident pronghorn is statewide archery only');
ok(hunts.filter(h => h.sp === 'elk' && h.who === 'general').length === 37, '37 general resident elk draws');
ok(hunts.filter(h => h.sp === 'elk' && h.who === 'landowner').length === 29, '29 landowner elk draws');
ok(hunts.filter(h => h.sp === 'elk' && h.who === 'general').every(h => h.resOnly && h.live === 'res'), 'general elk is resident only');
ok(!/"raw"|rate1|"a1"|"s1"/.test(pub), 'public file has no applicant counts or raw rates');
ok(!/—|–/.test(html + find), 'Nebraska pages have no em dash or en dash');
ok(/Nebraska Game and Parks/.test(html), 'page names Game and Parks');
ok(/statewide archery/i.test(html) && /resident only/i.test(html), 'page states the nonresident pronghorn limit');
ok(NE_META.year === 2025, 'newest posted draw is 2025');
ok(/nebraska\/find.html/.test(readFileSync(join(root, 'find.html'), 'utf8')), 'Colorado finder links to Nebraska');
ok((readFileSync(join(root, 'find.html'), 'utf8').match(/nebraska\/find.html">Nebraska/g) || []).length === 2, 'Colorado finder lists Nebraska once in the picker and once in the footer');

const bands = new Set([0, 0.01, 0.05, 0.25, 0.75, 1]);
let bad = 0;
for (const h of hunts) {
  for (const v of Object.values(h.bp || {})) if (!bands.has(v)) bad++;
}
ok(bad === 0, 'stored values are bands');

const pine = EH['deer|nr|Pine Ridge MDCA|any'];
ok(pine && pine.bp['0'] === 0 && pine.bp['1'] === 0.75, 'Pine Ridge nonresident bands match 2025 first-choice rows');
const elk = EH['elk|bull|gen|res|1'];
ok(elk && elk.resOnly && elk.points === 'bonus', 'unit 1 general bull is a resident bonus-point hunt');

if (fails) { console.error(fails + ' FAIL'); process.exit(1); }
console.log('ALL PASS');
