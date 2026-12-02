// Fail when find/season-dates.json disagrees with the brochure fixture.
import {readFileSync} from 'fs';

const fixture = JSON.parse(readFileSync(new URL('../find/season-dates-fixture.json', import.meta.url), 'utf8'));
const got = JSON.parse(readFileSync(new URL('../find/season-dates.json', import.meta.url), 'utf8')).co.hunts;
const groups = fixture.groups;
const hunts = fixture.hunts;
let bad = 0;

function same(a, b){
  return JSON.stringify(a || null) === JSON.stringify(b || null);
}

for(const code of Object.keys(hunts)){
  if(!same(got[code], hunts[code])){
    bad++;
    console.error(code);
    console.error('  file    ', JSON.stringify(got[code] || null));
    console.error('  fixture ', JSON.stringify(hunts[code]));
  }
}

const counts = {};
for(const [name, codes] of Object.entries(groups)){
  const missing = codes.filter(code => !hunts[code]);
  if(missing.length){
    bad++;
    console.error(name, 'missing from fixture', missing.join(' '));
  }
  counts[name] = codes.length;
}

if(bad){
  console.error('failed', bad);
  process.exit(1);
}
console.log('ok', Object.keys(hunts).length, 'codes');
for(const [name, n] of Object.entries(counts)) console.log(name, n);
