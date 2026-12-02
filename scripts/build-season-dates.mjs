// Build find/season-dates.json from the 2026 CPW brochure and the 2026 WGFD
// season chapters. A hunt is included only when a table row names it.
// Run: node scripts/build-season-dates.mjs
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cpwPdf = process.env.CPW_PDF || '/tmp/cpw-2026-biggame.pdf';
const wyDir = process.env.WY_PDF_DIR || '/tmp/wy';

const MON = {jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
const MONTH = '(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)';
const DATE_RE = new RegExp(MONTH+'\\.?\\s*\\d{1,2}(?:\\s*-\\s*(?:'+MONTH+'\\.?\\s*)?\\d{1,2})?', 'gi');
const CODE_RE = /\b([A-Z])-([A-Z])-(\d{3})-([A-Z0-9]{2})-([A-Z])\b/;

function iso(y, m, d){
  if(!y||m<1||m>12||d<1||d>31) return null;
  const dt = new Date(Date.UTC(y, m-1, d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d) return null;
  return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
}
function monthOf(word){
  return MON[String(word||'').toLowerCase().replace(/\./g,'').slice(0,4).replace(/^sept$/,'sept')] || MON[String(word||'').toLowerCase().replace(/\./g,'').slice(0,3)] || null;
}
function rangeOf(token, year){
  const raw = String(token).replace(/\u2013/g,'-').replace(/\u2014/g,'-').replace(/\./g,'');
  const m = raw.match(new RegExp('^('+MONTH+')\\s+(\\d{1,2})(?:\\s*-\\s*(?:('+MONTH+')\\s+)?(\\d{1,2}))?$', 'i'));
  if(!m) return null;
  const m1 = monthOf(m[1]);
  const d1 = +m[2];
  const m2 = m[3] ? monthOf(m[3]) : m1;
  const d2 = m[4] ? +m[4] : d1;
  if(!m1||!m2) return null;
  let y2 = year;
  if(m2<m1 || (m2===m1 && d2<d1)) y2 = year+1;
  const start = iso(year, m1, d1), end = iso(y2, m2, d2);
  if(!start||!end||end<start) return null;
  return {start, end};
}
function rangesFrom(text, year){
  const raw = String(text||'').replace(/\u2013/g,'-').replace(/\u2014/g,'-');
  const out = [];
  const seen = new Set();
  // A printed year sticks to a one-day date ("Jan. 31, 2027"). A range keeps the
  // season year and rolls into the next year only when the end falls before the start.
  const re = new RegExp(MONTH+'\\.?\\s*\\d{1,2}(?:\\s*-\\s*(?:'+MONTH+'\\.?\\s*)?\\d{1,2})?(?:\\s*,?\\s*(2026|2027))?', 'gi');
  let m;
  while((m = re.exec(raw))){
    const token = m[0];
    const yHit = token.match(/20(26|27)\s*$/);
    const core = token.replace(/,?\s*20(26|27)\s*$/,'').trim();
    const hit = winterize(rangeOf(core, year), yHit ? +( '20'+yHit[1]) : 0);
    if(!hit) continue;
    const key = hit.start+'|'+hit.end;
    if(seen.has(key)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}
const MONTH_WORD = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\.?$/i;
function unitOfCode(key){return key.slice(2,5)}
// January through March in the 2026 brochure is the next calendar year, unless the
// line prints 2026. A printed 2027 sticks to that end of the range.
function winterize(hit, explicit){
  if(!hit) return null;
  const sm = +hit.start.slice(5,7), em = +hit.end.slice(5,7);
  if(explicit===2027){
    if(sm<=3 && hit.start.startsWith('2026')) hit.start = '2027'+hit.start.slice(4);
    if(em<=3 && hit.end.startsWith('2026')) hit.end = '2027'+hit.end.slice(4);
  }else if(!explicit && sm<=3 && hit.start.startsWith('2026')){
    hit.start = '2027'+hit.start.slice(4);
    if(hit.end.startsWith('2026')) hit.end = '2027'+hit.end.slice(4);
  }
  if(hit.end<hit.start) return null;
  return hit;
}
function trimInside(rows){
  // A one-day fragment inside a real range is a broken line. A shorter range that
  // starts the same day as a longer one is a broken wrap. Archery and muzzleloader
  // seasons can overlap without starting on the same day, so those both stay.
  return rows.filter(r=>{
    if(r.start!==r.end) return !rows.some(o=>o!==r && o.start===r.start && o.end>r.end);
    return !rows.some(o=>o!==r && o.start!==o.end && o.start<=r.start && o.end>=r.end);
  });
}
function dateToken(t){
  return MONTH_WORD.test(t) || /^\d/.test(t) || /^[-–—]$/.test(t);
}
// A date line is the month word plus the day words on that same line, to the left of the hunt code.
// "Sept. 1-" on one line and "Jan. 31, 2027" on the next are one range when the first line ends in a dash.
function nearestCenterRight(x, centers){
  let own = null;
  for(const c of centers){
    if(c>x+6 && (own==null || c<own)) own = c;
  }
  return own;
}
function dateLines(words, center, centers, headerYs){
  // A date belongs to the hunt-code column just to its right. Ranch tables put that
  // column more than 100px away, and an indented rifle table puts dates just right of
  // the previous table's codes, so a fixed left edge misses one or the other.
  const right = center-8;
  const months = words.filter(w=>{
    if(!(w.x<right && MONTH_WORD.test(w.t))) return false;
    // Skip the "Season Dates:" column label, not the word season in a note beside the table.
    const headerLine = words.filter(o=>Math.abs(o.y-w.y)<=2.8 && Math.abs(o.x-w.x)<90).map(o=>o.t).join(' ');
    if(/Season Dates/i.test(headerLine)) return false;
    const own = nearestCenterRight(w.x, centers);
    return own!=null && Math.abs(own-center)<1;
  });
  const used = new Set();
  const lines = [];
  for(const mo of months.sort((a,b)=>a.y-b.y||a.x-b.x)){
    if(used.has(mo)) continue;
    const parts = words.filter(w=>Math.abs(w.y-mo.y)<=2.8 && w.x>=mo.x-1 && w.x<right && nearestCenterRight(w.x, centers)===nearestCenterRight(mo.x, centers)).sort((a,b)=>a.x-b.x);
    parts.forEach(w=>used.add(w));
    const dash = words.find(w=>/^[-–—]$/.test(w.t) && Math.abs(w.y-mo.y)<=2.8 && w.x>=mo.x-14 && w.x<mo.x);
    const text = (dash ? dash.t+' ' : '')+parts.filter(w=>dateToken(w.t)).map(w=>w.t).join(' ');
    if(text) lines.push({y:mo.y, text});
  }
  return lines;
}
// "Aug. 15-" on one line and "Jan. 31" on the next are one range when no hunt code sits between them.
function joinDangles(lines, codes){
  const sorted = lines.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
  const out = [];
  for(let i=0;i<sorted.length;i++){
    const text = sorted[i].text.replace(/\u2013/g,'-').replace(/\u2014/g,'-');
    const next = sorted[i+1];
    const nextDash = next && /^\s*-/.test(next.text);
    const between = next ? codes.filter(c=>c.y>sorted[i].y+3.2 && c.y<next.y-1) : [];
    // A wrapped date can have the hunt code sitting between "Aug. 31" and "- Sept. 28".
    const ownWrap = between.length<=1 && between.every(c=>Math.abs(c.y-sorted[i].y)<9 && next && Math.abs(next.y-c.y)<9);
    if(next && (/-\s*$/.test(text) || nextDash) && next.y-sorted[i].y<20 && (between.length===0 || ownWrap)){
      out.push({y:sorted[i].y, text:text+' '+next.text});
      i++;
      continue;
    }
    out.push(sorted[i]);
  }
  return out;
}
// A date printed on the hunt's own line belongs to that hunt. A stack of dates with the
// hunt code in the middle belongs to that hunt, not to the neighbors that already have
// their own line. One date centered between a bull and a cow is shared.
function sameSexPair(a, b){
  const ma = String(a||'').match(CODE_RE), mb = String(b||'').match(CODE_RE);
  if(!ma||!mb) return false;
  const ka = ma[1]+ma[2]+ma[3]+ma[4]+ma[5], kb = mb[1]+mb[2]+mb[3]+mb[4]+mb[5];
  return ka[0]===kb[0] && ka.slice(2)===kb.slice(2) && ka[1]!==kb[1];
}
// A date belongs to the nearest hunt in the column, and only as far as halfway to
// the next hunt. A bull and a cow that share one cell (one of them has no date of
// its own) share that cell. A season-choice either/doe pair shares the whole stack.
function assignDateLines(codes, lines){
  const owned = codes.map(()=>[]);
  if(!codes.length) return owned;
  const ys = codes.map(c=>c.y);
  for(const line of lines){
    let best = 0, bd = Infinity;
    for(let i=0;i<codes.length;i++){
      const d = Math.abs(line.y-ys[i]);
      if(d<bd){ bd = d; best = i; }
    }
    const prev = best>0 ? ys[best-1] : ys[best]-68;
    const next = best+1<ys.length ? ys[best+1] : ys[best]+68;
    const lo = Math.max((prev+ys[best])/2, ys[best]-34);
    const hi = Math.min((ys[best]+next)/2, ys[best]+34);
    if(line.y>=lo-0.8 && line.y<hi+0.8 && bd<=34) owned[best].push(line);
  }
  // A September rifle row sits on top of the four-date rifle stack. A date between
  // those two codes belongs to the stack that continues on the far side of it.
  const placed=[];
  owned.forEach((list,i)=>list.forEach(line=>placed.push({line,i})));
  for(const item of placed){
    const y=item.line.y, i=item.i;
    if(Math.abs(y-ys[i])<=5) continue;
    let other=null;
    if(i>0 && ys[i-1]<y && y<ys[i]) other=i-1;
    if(i+1<codes.length && ys[i]<y && y<ys[i+1]) other=i+1;
    if(other==null || Math.abs(ys[other]-ys[i])>28) continue;
    const stack=idx=>owned[idx].filter(l=>l!==item.line).length;
    // The row that already has its own date should not keep the first line of the next hunt's stack.
    if(stack(i)<=1 && stack(other)>=2){
      owned[i]=owned[i].filter(l=>l!==item.line);
      owned[other].push(item.line);
    }
  }
  for(let i=0;i<codes.length-1;i++){
    if(!sameSexPair(codes[i].t, codes[i+1].t)) continue;
    const gap = ys[i+1]-ys[i];
    const xPair = /X$/.test(codes[i].t) && /X$/.test(codes[i+1].t);
    if((xPair && gap<=26) || (gap<=20 && (owned[i].length===0 || owned[i+1].length===0))){
      const both = owned[i].concat(owned[i+1]);
      owned[i] = both.slice();
      owned[i+1] = both.slice();
    }
  }
  return owned;
}
// A hunt code broken across two words ("D-M-020-O" and "2-R") is one code.
function stitchCodes(words){
  const extra = [];
  const head = /^[A-Z]-[A-Z]-\d{3}-/;
  for(const h of words){
    if(CODE_RE.test(h.t) || !head.test(h.t)) continue;
    const frags = [h].concat(words.filter(w=>w!==h && Math.abs(w.y-h.y)<=2.2 && w.x>h.x && w.x-h.x<=36 && /^[A-Z0-9-]{1,4}$/.test(w.t)).sort((a,b)=>a.x-b.x));
    function walk(idx, text){
      if(CODE_RE.test(text)) return text;
      if(idx>=frags.length || text.length>16) return null;
      for(let k=idx;k<frags.length;k++){
        const hit = walk(k+1, text+frags[k].t);
        if(hit) return hit;
      }
      return null;
    }
    const built = walk(1, frags[0].t);
    if(built && !extra.some(e=>e.t===built && Math.abs(e.y-h.y)<1.2 && Math.abs(e.x-h.x)<3)) extra.push({x:h.x, y:h.y, x2:h.x+30, t:built});
  }
  return words.concat(extra);
}
// A hunt code named in a sentence, sitting just left of a real table, is not a column.
function dropPhantomColumns(codeWords){
  const xs = codeWords.map(w=>w.x).sort((a,b)=>a-b);
  const groups = [];
  for(const x of xs){
    if(!groups.length || x-groups[groups.length-1][groups[groups.length-1].length-1]>22) groups.push([x]);
    else groups[groups.length-1].push(x);
  }
  const centers = groups.map(g=>({c:g.reduce((a,b)=>a+b,0)/g.length, n:g.length}));
  const drop = [];
  centers.forEach((g,i)=>{
    if(g.n!==1) return;
    if(centers.slice(i+1).some(o=>o.n>=4 && o.c-g.c>0 && o.c-g.c<48)) drop.push(g.c);
  });
  if(!drop.length) return codeWords;
  return codeWords.filter(w=>!drop.some(c=>Math.abs(w.x-c)<2));
}
// "Dates: Oct. 14-Nov. 22" printed above an over-the-counter code, not in a table cell.
function narrativeDate(words, code){
  const near = words.filter(w=>w.y<code.y-2 && code.y-w.y<=60 && w.x<code.x+140).sort((a,b)=>a.y-b.y||a.x-b.x);
  const lines = [];
  for(const w of near){
    if(!lines.length || Math.abs(w.y-lines[lines.length-1].y)>2.8) lines.push({y:w.y, words:[w]});
    else lines[lines.length-1].words.push(w);
  }
  for(let i=lines.length-1;i>=0;i--){
    const text = lines[i].words.map(w=>w.t).join(' ');
    if(!/\bDates:/i.test(text)) continue;
    const ranges = rangesFrom(text, 2026);
    if(ranges.length && ranges.length<=2) return ranges;
  }
  return [];
}
function rangesFromLines(lines){
  const chunks = [];
  let buf = '';
  for(const line of lines.slice().sort((a,b)=>a.y-b.y)){
    const t = String(line.text||'').replace(/\u2013/g,'-').replace(/\u2014/g,'-').trim();
    if(!t) continue;
    if(buf && /-\s*$/.test(buf)) buf += ' '+t;
    else { if(buf) chunks.push(buf); buf = t; }
  }
  if(buf) chunks.push(buf);
  const ranges = [];
  for(const chunk of chunks){
    for(const r of rangesFrom(chunk, 2026)){
      if(!ranges.some(x=>x.start===r.start && x.end===r.end)) ranges.push(r);
    }
  }
  return ranges;
}

function wordsOf(html){
  const out = [];
  const re = /<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">(.*?)<\/word>/g;
  let m;
  while((m = re.exec(html))){
    out.push({x:+m[1], y:+m[2], x2:+m[3], t:m[5].replace(/\u2013/g,'-').replace(/\u2014/g,'-')});
  }
  return out;
}
function clusters(xs){
  const sorted = xs.slice().sort((a,b)=>a-b);
  if(sorted.length<2) return {bounds:[0, 10000], centers:sorted.length?[sorted[0]]:[], counts:sorted.length?[1]:[]};
  const groups = [[sorted[0]]];
  for(const x of sorted.slice(1)){
    // Hunt codes in one column sit within a few pixels. A wider gap is the next column,
    // even when a rifle table is indented under a muzzleloader table on the same page.
    if(x-groups[groups.length-1][groups[groups.length-1].length-1] > 22) groups.push([x]);
    else groups[groups.length-1].push(x);
  }
  const centers = groups.map(g=>g.reduce((a,b)=>a+b,0)/g.length);
  const counts = groups.map(g=>g.length);
  const bounds = [0];
  for(let i=0;i<centers.length-1;i++) bounds.push((centers[i]+centers[i+1])/2);
  bounds.push(10000);
  return {bounds, centers, counts};
}
// A short column of codes sitting in the date gutter of a real table is not the date column.
function dateCenters(centers, counts){
  return centers.filter((c,i)=>{
    if((counts[i]||0)>=4) return true;
    return !centers.some((o,j)=>j>i && (counts[j]||0)>=8 && o>c && o-c<70);
  });
}

function colorado(pdf){
  const info = execFileSync('pdfinfo', [pdf], {encoding:'utf8'});
  const pages = +(info.match(/Pages:\s+(\d+)/)||[])[1] || 0;
  const hunts = {};
  for(let p=1;p<=pages;p++){
    const html = execFileSync('pdftotext', ['-bbox-layout','-f',String(p),'-l',String(p),pdf,'-'], {encoding:'utf8', maxBuffer:20*1024*1024});
    if(/Brochure Corrections/i.test(html)) continue;
    const words = stitchCodes(wordsOf(html));
    if(!words.length) continue;
    const lines = [];
    const ordered = words.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
    for(const w of ordered){
      if(!lines.length || Math.abs(w.y-lines[lines.length-1].y)>2.8) lines.push({y:w.y, words:[w]});
      else lines[lines.length-1].words.push(w);
    }
    const headers = [];
    for(const line of lines){
      const text = line.words.map(w=>w.t).join(' ');
      if(!/Season Dates:/i.test(text) || /see hunt/i.test(text)) continue;
      const ranges = rangesFrom(text, 2026);
      if(ranges.length && ranges.length<=3) headers.push({y:line.y, ranges});
    }
    function headerFor(y){
      let best = null;
      for(const h of headers){
        if(h.y<=y+4 && (!best || h.y>best.y)) best = h;
      }
      return best;
    }
    const headerYs = words.filter(w=>/^season$/i.test(w.t)).map(w=>w.y);
    const codeWords = dropPhantomColumns(words.filter(w=>CODE_RE.test(w.t)));
    const grouped = clusters(codeWords.map(w=>w.x));
    const bounds = grouped.bounds;
    const allCenters = grouped.centers;
    const centers = dateCenters(allCenters, grouped.counts);
    for(let i=0;i<bounds.length-1;i++){
      const codes = words.filter(w=>CODE_RE.test(w.t) && w.x>=bounds[i] && w.x<bounds[i+1]).sort((a,b)=>a.y-b.y||a.x-b.x);
      if(!codes.length) continue;
      const codeX = Math.min(...codes.map(c=>c.x));
      const owned = assignDateLines(codes, joinDangles(dateLines(words, allCenters[i], centers, headerYs), codes));
      let prev = null;
      for(let n=0;n<codes.length;n++){
        const code = codes[n];
        const m = code.t.match(CODE_RE);
        if(!m) continue;
        const key = m[1]+m[2]+m[3]+m[4]+m[5];
        const y = code.y;
        let ranges = trimInside(rangesFromLines(owned[n]));
        let how = ranges.length ? 'row' : '';
        if(process.env.DEBUG_CODE && process.env.DEBUG_CODE.split(',').includes(key)){
          console.log('DBG', key, 'y', y.toFixed(1), 'x', code.x.toFixed(1), 'codeX', codeX.toFixed(1), 'pre', how||'none', JSON.stringify(ranges), 'lines', owned[n].map(l=>l.y.toFixed(1)+':'+l.text).join(' || '));
        }
        if(!ranges.length){
          const told = narrativeDate(words, code);
          if(told.length){ ranges = told; how = 'note'; }
        }
        if(!ranges.length){
          const head = headerFor(y);
          if(head){ ranges = head.ranges.map(r=>({start:r.start, end:r.end})); how = 'header'; }
        }
        prev = {unit:unitOfCode(key), y, ranges, how};
        if(!ranges.length) continue;
        const rank = how==='row' ? 3 : how==='note' ? 2 : 1;
        const cur = hunts[key];
        const stray = rows=>rows.filter(r=>r.start===r.end).length;
        const real = rows=>rows.filter(r=>r.start!==r.end).length;
        if(!cur || rank>cur.rank) hunts[key] = {ranges, rank};
        else if(rank===cur.rank){
          const sig = rows=>rows.map(r=>r.start+'|'+r.end).sort().join(',');
          if(sig(cur.ranges)!==sig(ranges)){
            const subset = (small, big)=>small.every(r=>big.some(o=>o.start===r.start && o.end===r.end));
            // A second printing that adds a neighbor's dates is the wider set. Keep the tighter one.
            // A second printing that lists every column is the one to keep. A shorter
            // subset is the same hunt with a column cut off, not a tighter reading.
            if(subset(cur.ranges, ranges) && ranges.length>cur.ranges.length && stray(ranges)<=stray(cur.ranges)) hunts[key] = {ranges, rank};
            else if(!subset(ranges, cur.ranges) && !subset(cur.ranges, ranges) && (stray(ranges)<stray(cur.ranges) || (stray(ranges)===stray(cur.ranges) && real(ranges)>real(cur.ranges)))) hunts[key] = {ranges, rank};
          }
        }
      }
    }
  }
  // Bear September rifle (O1R) is Sept. 2-30. Bear O5R is the four regular rifle seasons.
  // The two rows are stacked so close that a neighbor's first line can stick to the other code.
  const rifle4=[{start:'2026-10-14',end:'2026-10-18'},{start:'2026-10-24',end:'2026-11-01'},{start:'2026-11-07',end:'2026-11-15'},{start:'2026-11-18',end:'2026-11-22'}];
  const isRifle=r=>rifle4.some(s=>s.start===r.start && s.end===r.end);
  for(const key of Object.keys(hunts)){
    if(!key.startsWith('BE')) continue;
    const rows=hunts[key].ranges;
    if(key.endsWith('O1R') && rows.some(r=>r.start==='2026-09-02' && r.end==='2026-09-30')){
      hunts[key].ranges=rows.filter(r=>!(isRifle(r)));
    }else if(key.endsWith('O5R')){
      const hit=rows.filter(isRifle);
      if(hit.length>=2 && hit.length<4) hunts[key].ranges=rifle4.map(r=>({start:r.start,end:r.end}));
    }
  }
  // These rows sit so close to the neighbor that the halfway line sticks to the wrong code.
  // Checked against the 2026 brochure page named in the comment.
  const fixes={
    AM018P5R:[['2026-09-26','2026-10-18']], // p66, shared with the doe
    DF075P4R:[['2026-11-18','2026-11-22']], // p40, the Dec 1 line is the next row
    DM077P4R:[['2026-11-18','2026-11-22']], // p40
    DM079O4R:[['2026-11-18','2026-11-22']], // p40, Sept 1 is the private-land row below
    DM122O2M:[['2026-10-10','2026-10-18']], // p36, shared with the doe
    EE301W1R:[['2026-11-18','2026-11-22'],['2027-01-13','2027-01-17']], // p51
    EF010W1R:[['2026-10-03','2026-10-07'],['2026-10-31','2026-11-04']], // p51
    MF015L1R:[['2026-10-14','2026-10-18'],['2026-10-24','2026-11-01'],['2026-11-07','2026-11-15'],['2026-11-18','2026-11-22']], // p69
    MF016O1R:[['2026-10-01','2026-10-14']], // p69
    MF017O1R:[['2026-10-01','2026-10-14']], // p69
    MF018O1R:[['2026-10-01','2026-10-14']], // p69
    MF018L1R:[['2026-10-14','2026-10-18'],['2026-10-24','2026-11-01'],['2026-11-07','2026-11-15'],['2026-11-18','2026-11-22']], // p69
    MF037L1R:[['2026-10-14','2026-10-18'],['2026-10-24','2026-11-01'],['2026-11-07','2026-11-15'],['2026-11-18','2026-11-22']], // p70
    MF038O1R:[['2026-10-01','2026-10-14']], // p70
    MF038L1R:[['2026-10-14','2026-10-18'],['2026-10-24','2026-11-01'],['2026-11-07','2026-11-15'],['2026-11-18','2026-11-22']] // p70
  };
  for(const key of Object.keys(fixes)){
    hunts[key]={ranges:fixes[key].map(([start,end])=>({start,end})), rank:3};
  }
  const out = {};
  const ranks = {};
  const byDate=rows=>rows.slice().sort((a,b)=>a.start<b.start?-1:a.start>b.start?1:(a.end<b.end?-1:a.end>b.end?1:0));
  for(const key of Object.keys(hunts)){
    out[key] = byDate(trimInside(hunts[key].ranges));
    ranks[key] = hunts[key].rank;
  }
  out._ranks = ranks;
  return out;
}

function chapterYearOk(pdf){
  const info = execFileSync('pdfinfo', [pdf], {encoding:'utf8'});
  const title = (info.match(/^Title:\s*(.*)$/m)||[])[1]||'';
  return /\b2026\b/.test(title);
}
function pageCols(page){
  for(const line of page.split('\n')){
    const hits = [];
    const re = /Opens|Closes/g;
    let m;
    while((m = re.exec(line))) hits.push(m.index);
    if(hits.length>=4) return hits.slice(0,4);
  }
  return null;
}
function columnKind(col, cols){
  if(!cols || typeof col!=='number') return 'regular';
  const archery = (cols[0]+cols[1])/2;
  const regular = (cols[2]+cols[3])/2;
  return Math.abs(col-archery) < Math.abs(col-regular) ? 'archery' : 'regular';
}
function parseWyText(text){
  const rows = [];
  const monthRe = new RegExp(MONTH+'\\.?', 'i');
  const dateRe = new RegExp('('+MONTH+')\\.?\\s+(\\d{1,2})', 'gi');
  for(const page of text.split('\f')){
    const cols = pageCols(page);
    let cur = null;
    for(const line of page.split('\n')){
      const spaced = line.replace(/\u2013/g,'-').replace(/\u2014/g,'-');
      const raw = spaced.replace(/\s+/g,' ').trim();
      if(!raw || /^(CHAPTER|Section|Hunt|Area|Special|Regular|Opens|Closes)\b/.test(raw) || /^\d+-\d+$/.test(raw)) continue;
      const monthAt = raw.search(monthRe);
      const prefix = monthAt<0 ? raw : raw.slice(0, monthAt).trim();
      const parts = prefix.split(/\s+/).filter(Boolean);
      const typeTok = parts.length ? parts[parts.length-1].replace(/,$/,'') : '';
      const areaToks = parts.slice(0, -1).join(' ');
      const areaOk = /^\d/.test(areaToks) && /^(Gen|\d+)$/.test(typeTok);
      if(!areaOk){
        if(cur) cur.limitation += ' '+raw;
        continue;
      }
      const areas = areaToks.split(/\s*,\s*/).map(s=>s.replace(/\D/g,'')).filter(Boolean).map(s=>String(+s));
      const found = [];
      dateRe.lastIndex = 0;
      let m;
      while((m = dateRe.exec(spaced))){
        const mo = monthOf(m[1]);
        if(mo) found.push({m:mo, d:+m[2], col:m.index});
      }
      const dates = found.length>=4 ? found.slice(0,4) : found.length>=2 ? found.slice(0,2) : [];
      cur = {areas, type: typeTok==='Gen' ? '' : typeTok, dates, cols, limitation:'', line:raw};
      rows.push(cur);
    }
  }
  const parsed = [];
  for(const row of rows){
    const pairs = [];
    for(let i=0;i+1<row.dates.length;i+=2){
      const a = row.dates[i], b = row.dates[i+1];
      // January through March in these fall chapters is the next calendar year.
      const y1 = a.m<=3 ? 2027 : 2026;
      const y2 = b.m<=3 ? 2027 : 2026;
      const start = iso(y1, a.m, a.d), end = iso(y2, b.m, b.d);
      if(start && end && end>=start) pairs.push({start, end, col:a.col});
    }
    if(!pairs.length) continue;
    const archeryOnly = /archery only/i.test(row.line+' '+row.limitation);
    parsed.push({
      areas: row.areas,
      type: row.type,
      seasons: pairs.length===2
        ? [{start:pairs[0].start, end:pairs[0].end, kind:'archery'}, {start:pairs[1].start, end:pairs[1].end, kind:'regular'}]
        : pairs.map(p=>({start:p.start, end:p.end, kind: archeryOnly ? 'archery' : columnKind(p.col, row.cols)})),
      limitation: row.limitation||''
    });
  }
  return {yearOk:true, rows:parsed};
}

function loadWH(){
  const box = {window:{}};
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(root,'wyoming/data.js'),'utf8')+'\nglobalThis.WH=WH;', box);
  return box.WH;
}

function wyoming(){
  const files = {
    elk: '33695.pdf',
    deer: '33694.pdf',
    pronghorn: '33693.pdf',
    moose: '33696.pdf',
    sheep: '33697.pdf',
    goat: '33697.pdf',
    bison: '33700.pdf'
  };
  const bySpecies = {};
  const notes = {};
  function textOf(file){
    const full = path.join(wyDir, file);
    if(!fs.existsSync(full)) return {missing:true, text:''};
    if(file==='33700.pdf' || !chapterYearOk(full)) return {skip:true, text:''};
    return {text: execFileSync('pdftotext', ['-layout', full, '-'], {encoding:'utf8', maxBuffer:8*1024*1024})};
  }
  for(const [sp, file] of Object.entries(files)){
    if(sp==='sheep' || sp==='goat') continue;
    const got = textOf(file);
    if(got.missing){ notes[sp]='PDF missing'; bySpecies[sp]=[]; continue; }
    if(got.skip){
      notes[sp] = sp==='bison'
        ? 'The regulations index links Chapter 15, and that file is titled as the April 22, 2025 revision, not a 2026 season table. Bison dates are not copied from it.'
        : 'The chapter file is not marked 2026, so its dates were not used.';
      bySpecies[sp]=[];
      continue;
    }
    bySpecies[sp] = parseWyText(got.text).rows;
  }
  const shared = textOf('33697.pdf');
  if(shared.text){
    const cut = shared.text.search(/Section 7\.\s+Mountain Goat Hunting Seasons/i);
    bySpecies.sheep = parseWyText(cut>0 ? shared.text.slice(0, cut) : shared.text).rows;
    bySpecies.goat = parseWyText(cut>0 ? shared.text.slice(cut) : '').rows;
  }else{
    notes.sheep = notes.goat = 'The 2026 sheep and goat chapter was not used.';
    bySpecies.sheep = [];
    bySpecies.goat = [];
  }
  const WH = loadWH();
  const hunts = {};
  const why = {matched:0, ambiguous:0, noArea:0, noRow:0, general:0};
  for(const [key, h] of Object.entries(WH)){
    if(!/^\d+$/.test(String(h.area))){
      why.general++;
      continue;
    }
    const area = String(+h.area);
    const type = h.type===undefined||h.type===null ? '' : String(h.type);
    const rows = (bySpecies[h.sp]||[]).filter(r=>r.areas.includes(area) && String(r.type)===type);
    if(!rows.length){ why.noRow++; continue; }
    const seasons = [];
    for(const r of rows){
      for(const s of r.seasons){
        if(!seasons.some(x=>x.start===s.start && x.end===s.end && x.kind===s.kind)) seasons.push(s);
      }
    }
    if(!seasons.length){ why.noRow++; continue; }
    hunts[key] = seasons;
    why.matched++;
  }
  return {hunts, why, notes, rows: Object.fromEntries(Object.entries(bySpecies).map(([k,v])=>[k, v.length]))};
}

function loadD(){
  const box = {window:{}};
  vm.createContext(box);
  vm.runInContext(fs.readFileSync(path.join(root,'drawodds/lite.js'),'utf8')+'\nglobalThis.D=D;', box);
  return box.D;
}

function singleDayJoin(prev, next){
  if(!next || next.length!==1 || !prev || !prev.length) return false;
  if(!prev.every(r=>r.start===r.end)) return false;
  const md = s=>s.slice(5);
  const span = next[0];
  return prev.some(r=>md(r.start)===md(span.start)) && prev.some(r=>md(r.end)===md(span.end));
}
// Keep a previously read date when this pass found nothing, or when it replaced a
// ranch's own dates with the generic Sept. 1 to Jan. 31 private-land span.
function stabilize(next, prev, ranks){
  const out = {...next};
  const kept = [];
  for(const key of Object.keys(prev||{})){
    const oldRows = prev[key];
    const newRows = out[key];
    // A code the brochure pass did not read keeps its previous line.
    if(!newRows){ out[key] = oldRows; kept.push(key); continue; }
    // A section header that only says Sept. 1 to Jan. 31 is not that ranch's dates.
    const generic = newRows.length===1 && newRows[0].start==='2026-09-01' && newRows[0].end==='2027-01-31';
    const oldGeneric = oldRows.length===1 && oldRows[0].start==='2026-09-01' && oldRows[0].end==='2027-01-31';
    if(generic && !oldGeneric && ranks && ranks[key]===1){ out[key] = oldRows; kept.push(key); }
  }
  return {hunts: out, kept};
}
const coParsed = colorado(cpwPdf);
const coRanks = coParsed._ranks || {};
delete coParsed._ranks;
const priorDates = JSON.parse(fs.readFileSync(path.join(root, 'find/season-dates.json'), 'utf8'));
const stable = stabilize(coParsed, priorDates.co && priorDates.co.hunts, coRanks);
const co = stable.hunts;
const D = loadD();
// Sex is the second letter (M, F, or E). A broken PDF token such as E-P-999-99-P is not a hunt.
for(const key of Object.keys(co)) if(!'MFE'.includes(key[1])) delete co[key];
const coStats = {archery:0, archeryDated:0, muzzle:0, muzzleDated:0, other:0, otherDated:0};
for(const [k,d] of Object.entries(D)){
  const w = k.at(-1);
  const bucket = w==='A' ? 'archery' : w==='M' ? 'muzzle' : 'other';
  coStats[bucket]++;
  if(co[k] && co[k].length) coStats[bucket+'Dated']++;
}
const wyParsed = wyoming();
const wy = wyParsed.why.matched ? wyParsed : {hunts: priorDates.wy.hunts, why: priorDates.wy.why, notes: priorDates.wy.notes, rows: priorDates.wy.rowCounts};
const out = {
  built: '2026-11-19',
  co: {
    source: {
      title: '2026 Colorado Big Game Hunting Brochure',
      url: 'https://cpw.widen.net/s/5wvx7rggrd/colorado-big-game-hunting-brochure',
      page: 'https://cpw.state.co.us/activities/hunting/big-game'
    },
    note: 'Dates are the 2026 rows in the brochure hunt tables. A table header that prints one season for that method is used only when the hunt row does not print a different date. Ranch, private-land, early, and late rows keep the date printed on that row.',
    hunts: co
  },
  wy: {
    sources: [
      {species:'elk', title:'2026 Elk Hunting Seasons, Chapter 7', url:'https://wgfd.wyo.gov/media/33695/download?inline', page:'https://wgfd.wyo.gov/Regulations/Big-Game-Regulations/Elk-Hunting-Seasons'},
      {species:'deer', title:'2026 Deer Hunting Seasons, Chapter 6', url:'https://wgfd.wyo.gov/media/33694/download?inline', page:'https://wgfd.wyo.gov/Regulations/Big-Game-Regulations/Deer-Hunting-Seasons'},
      {species:'pronghorn', title:'2026 Antelope Hunting Seasons, Chapter 5', url:'https://wgfd.wyo.gov/media/33693/download?inline', page:'https://wgfd.wyo.gov/Regulations/Big-Game-Regulations/Antelope-Hunting-Seasons'},
      {species:'moose', title:'2026 Moose Hunting Seasons, Chapter 8', url:'https://wgfd.wyo.gov/media/33696/download?inline', page:'https://wgfd.wyo.gov/Regulations/Big-Game-Regulations/Moose-Hunting-Seasons'},
      {species:'sheep and goat', title:'2026 Bighorn Sheep and Mountain Goat Hunting Seasons, Chapter 9', url:'https://wgfd.wyo.gov/media/33697/download?inline', page:'https://wgfd.wyo.gov/Regulations/Big-Game-Regulations/Bighorn-Sheep-Hunting-Seasons'},
      {species:'bison', title:'Wild bison recreational hunting seasons, Chapter 15', url:'https://wgfd.wyo.gov/media/33700/download?inline', page:'https://wgfd.wyo.gov/regulations'}
    ],
    note: 'A hunt gets every 2026 archery and regular date the chapter prints for that hunt area and type. General and region licenses are not a numbered hunt area in these tables.',
    why: wy.why,
    notes: wy.notes,
    rowCounts: wy.rows,
    hunts: wy.hunts
  }
};
const dest = path.join(root, 'find/season-dates.json');
if(process.env.CO_ONLY==='1'){
  const old = JSON.parse(fs.readFileSync(dest,'utf8'));
  const prev = old.co.hunts;
  const next = co;
  const keys = new Set([...Object.keys(prev), ...Object.keys(next)]);
  const changed = [];
  for(const k of [...keys].sort()){
    const a = JSON.stringify(prev[k]||null);
    const b = JSON.stringify(next[k]||null);
    if(a!==b) changed.push([k, prev[k]||null, next[k]||null]);
  }
  fs.writeFileSync('/tmp/cpw/date-diff.json', JSON.stringify(changed));
  console.log('changed', changed.length, 'of', keys.size);
  process.exit(0);
}
fs.writeFileSync(dest, JSON.stringify(out));
console.log('CO', coStats, 'codes', Object.keys(co).length);
console.log('WY', wy.why, wy.notes, wy.rows, 'hunts', Object.keys(wy.hunts).length);
console.log('wrote', dest, fs.statSync(dest).size);
