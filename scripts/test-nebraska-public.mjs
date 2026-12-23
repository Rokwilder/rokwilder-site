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
const unit5Early = EH['elk|antlerless|gen|res|5|early'];
ok(unit5Early && unit5Early.bp['0'] === 0.05, 'unit 5 early antlerless 2025 is Few, matching the printed 5 percent');

const history = JSON.parse(readFileSync(join(root, 'find/history/nebraska.json'), 'utf8'));
const u11 = history.hunts['elk|bull|gen|res|11'].y['2023'];
ok(u11 && u11['1'] == null && u11['5'] == null && u11['8'] == null, 'unit 11 general bull 2023 leaves blank point pools omitted');
ok(u11 && u11['7'] === 0.25 && u11['9'] === 0, 'unit 11 general bull 2023 keeps 7 and 9 on their own point columns');
const u14 = history.hunts['elk|bull|gen|res|14'].y['2023'];
ok(u14 && u14['8'] == null && u14['9'] === 0, 'unit 14 general bull 2023 leaves 8 blank and 9 as nobody drew');
const sand = history.hunts['pronghorn|res|Eastern Sandhills firearm|firearm'].y;
ok(sand['2024'] && sand['2024']['5'] == null && sand['2024']['3'] === 1, 'eastern sandhills firearm 2024 omits the blank 5-point pool');
ok(sand['2025'] && sand['2025']['5'] === 1, 'eastern sandhills firearm 2025 still shows all drew at 5 points');
const loKeys = Object.keys(history.hunts).filter(k => k.includes('|lo|'));
ok(loKeys.length === 29, 'history still has 29 landowner elk hunts');
ok(loKeys.filter(k => !/\|13[12]$/.test(k)).every(k => history.hunts[k].y['2023'] && history.hunts[k].y['2024'] && history.hunts[k].y['2025']), 'matched landowner elk hunts include 2023, 2024, and 2025');
ok(loKeys.filter(k => /\|13[12]$/.test(k)).every(k => !history.hunts[k].y['2023'] && !history.hunts[k].y['2024'] && history.hunts[k].y['2025']), 'units 131 and 132 stay unmatched to the old unit 13 rows');
const u11a = history.hunts['elk|antlerless|gen|res|11|season'].y;
ok(u11a['2023'] && u11a['2023']['0'] === 0.25 && u11a['2024'] && u11a['2024']['0'] === 1, 'unit 11 general antlerless includes 2023 some drew and 2024 all drew');
ok(history.hunts['elk|antlerless|gen|res|5|early'].y['2025']['0'] === 0.05, 'unit 5 early antlerless history 2025 is Few');
ok(!/"raw"|applicant|drawn/.test(JSON.stringify(history)), 'nebraska history stays banded');

if (fails) { console.error(fails + ' FAIL'); process.exit(1); }
console.log('ALL PASS');
