// Find Your Hunt: Utah. Same look and verdict cutoffs as the Colorado tool (../find/find.js).
// Odds come from Utah DWR's 2026 draw results (utahdraws.com/drawodds, 1st choice) and Utah's published draw rules:
//  - Preference-point hunts (general buck deer, most antlerless): permits go to the most points first, so the odds at
//    your points are what share of 2026 first-choice applicants at your points (or fewer) drew. More points never lowers it.
//  - Bonus-point hunts (limited-entry, once-in-a-lifetime, antlerless moose): Utah Admin. Rule R657-62-8. Half the permits
//    (the max-point quota) go to the highest point holders; the rest are drawn at random among everyone left, and each
//    applicant gets one random number plus one per bonus point, keeping the lowest. We replay that rule on DWR's own 2026
//    applicant counts and quotas to get the chance for one applicant at your points (build_utah.py, bonus_model).
//  - Draw-only youth elk: straight random draw, no points.
//  - Limited-entry turkey: one shared resident/nonresident quota; 15% drawn in a separate youth drawing (R657-62-25).
// Free shows the verdict word and the harvest-success band. Exact numbers (draw %, odds by points, points needed, draw tables,
// permits, applicants, harvest %, hunter counts) are Research Pass only and are not in the public data file (band values only).
(function(){
const $=id=>document.getElementById(id);const Q=new URLSearchParams(location.search);
const FP=window.RW_FP===true;   // true only when a Research Pass data file is loaded (member loader; not on the site yet)
const FPN='<span class="fpn">Exact odds and harvest %: Research Pass</span>';
// What the Research Pass adds: shown on the free results only (hidden when Research Pass data is loaded). Every line is something the
// Research Pass view of this page really shows (see the FP branches); prices match pricing.html.
const fpBox=()=>(FP||window.RW_FP===true)?'':`<aside class="fpbox rw-fp-cta" aria-label="What the Research Pass adds"><p class="fpt">What the Research Pass adds on top of this list</p><ul><li>Exact draw odds at every point level, in 9 states across the West and Plains, where we have published them</li><li>Find Your Hunt, the Hunt Planner, and the AI Hunt Advisor</li><li>Past draws, and a multi-year look where we have the years</li><li>Exact harvest success % and how many hunters it's based on</li></ul><p class="fpp">This list is the free look: verdicts and harvest bands. Exact percentages are not in the public file. The UnitIQ Research Pass is research before the draw: exact draw odds, Find Your Hunt, the Hunt Planner, and the AI Hunt Advisor in 9 states across the West and Plains. No hotspot maps, glassing spots, or waypoints. Research Pass: $29.99 a year. Founding Hunter: $19.99 a year for the first 200 members, locked as long as you keep renewing.<span class="rw-offer" data-pricing="../pricing.html" data-kind="aside"></span></p><p class="renew">Founding Hunter price: renews every year at $19.99, locked as long as you keep renewing. Regular price: renews every year at $29.99. You can cancel anytime from your account.</p></aside>`;
const fpLine=()=>(FP||window.RW_FP===true)?'':`<p class="fpl rw-fp-cta">Exact odds and harvest numbers for every hunt come with the Research Pass<span class="rw-offer" data-pricing="../pricing.html" data-kind="paren"></span></p>`;
const paid=()=>window.RWGate?RWGate.paid():FP;
const isSample=k=>{const n=UH[k]&&UH[k].name;return n==='Manti'||n==='La Sal Mtns'};
const yOK=y=>y.ok!=null?!!y.ok:sumN(y.raw)>=10;   // band-only files carry an ok flag (10+ youth applied) instead of the counts
const MAXP=33;
let S={sp:'elk',pl:'elk-le',res:'res',pts:0,w:'',sx:'',sea:'',unit:'',so:'',mc:'',ord:'',yo:0,priv:0,n:25,tab:'list',mv:null,mu:null,ol:null};
let wide=false;
// Bighorn sheep is split into Desert bighorn and Rocky Mountain bighorn, using Utah DWR's own hunt types:
// sheep-dbs (hunt codes DS) = desert; sheep-rbs (RS) and sheep-ewe (RE) = Rocky Mountain.
let SK='';
const SPUI=sp=>sp=='sheep-d'||sp=='sheep-rm'?'sheep':sp;
const sheepKindOf=pl=>pl=='sheep-dbs'?'d':(pl=='sheep-rbs'||pl=='sheep-ewe')?'rm':'';
const sheepOK=h=>!SK||h.sp!='sheep'||sheepKindOf(h.pool)==SK;
const spName=()=>SK?(SK=='d'?'Desert bighorn':'Rocky Mountain bighorn'):SP[S.sp];
let unitCtl=null;
function utUnits(k){const h=UH[k];return [h.name].concat(h.b||[])}
const SP={elk:'Elk',deer:'Deer',pronghorn:'Pronghorn',moose:'Moose',bison:'Bison',sheep:'Bighorn sheep',goat:'Mountain goat',bear:'Black bear',turkey:'Turkey',crane:'Sandhill crane',swan:'Tundra swan',sgrouse:'Greater sage-grouse',stgrouse:'Sharp-tailed grouse'};
const PL=UT_META.pools;const poolsOf=sp=>Object.keys(PL).filter(k=>PL[k][0]==sp&&(sp!='sheep'||!SK||sheepKindOf(k)==SK));
// Sex of each permit, from Utah DWR's own wording. Big game: the hunt's legal animal (bull, buck, ram, bearded = male; cow, doe, ewe = female).
// "Hunter's choice" means either sex may be taken (2026 Big Game Application Guidebook, Definitions p. 79). Bison: hunter's choice except the
// "cow only" hunts in the guidebook's 2026 bison table (p. 65) and DWR's 2025 draw results. Mountain goat: hunter's choice (R657-62, goat
// listed as "mountain goat (hunter's choice)"). Draw-only youth "any bull/hunter's choice" elk: may take a bull or an antlerless elk (p. 54).
// Black bear: any bear except a cub or a sow with cubs (Black Bear, Cougar & Furbearer Guidebook). Bird permits (crane, swan, grouse) are not sex-specific.
const BI_COW=new Set(['BI6505','BI6506','BI6529','BI6536','BI6539']);
const SXN={'':'Any',M:'Male',F:'Female',E:'Either sex'};
function sxOf(k){const h=UH[k],x=(h.sex||'').toUpperCase();if(/^(BULL|BUCK|RAM|BEARDED)$/.test(x))return'M';if(/^(COW|DOE|EWE)$/.test(x))return'F';
 if(/HUNTER.S CHOICE/.test(x))return'E';if(h.sp=='bison')return BI_COW.has(k)?'F':'E';if(!x&&['goat','bear','crane','swan','sgrouse','stgrouse'].includes(h.sp))return'E';return null}
const SX={};if(typeof UH!='undefined')for(const k in UH)SX[k]=sxOf(k);
function sexOk(sx){if(!S.sx)return true;if(sx==S.sx)return true;return (sx=='E'||sx==''||sx==null)&&S.sx!='E'}
const sxOK=k=>sexOk(SX[k]);
const SXW={elk:{M:'bull',F:'cow (antlerless)',E:'youth any bull or antlerless'},deer:{M:'buck',F:'doe (antlerless)'},pronghorn:{M:'buck',F:'doe'},moose:{M:'bull',F:'cow (antlerless)'},bison:{F:'cow only',E:"hunter's choice: bull or cow"},sheep:{M:'ram',F:'ewe'},goat:{E:"hunter's choice: billy or nanny"},bear:{E:'any bear except a cub or a sow with cubs'},turkey:{M:'bearded turkey'}};
const sxAvail=sp=>{const o=new Set();for(const k in UH)if(UH[k].sp==sp&&sheepOK(UH[k])&&SX[k])o.add(SX[k]);return['M','F','E'].filter(x=>o.has(x))};
function sxNote(sp,av){const w=SXW[sp]||{};const lead=window.RWLong?RWLong.sexNote(sp,av):'';return (lead?lead+' ':'')+av.map(x=>`${SXN[x]} means ${w[x]||(x=='E'?'either sex':SXN[x].toLowerCase())}`).join('. ')+". From Utah DWR's hunt tables. Only the choices this species has are shown."}
const sxPools=sp=>poolsOf(sp).filter(pl=>!S.sx||Object.keys(UH).some(k=>UH[k].pool==pl&&sexOk(SX[k])));
// Youth draw-only elk is either-sex, so a cow filter used to land on it and show 0 hunts.
// An exact female or male pool is an adult hunt type. Show me all ignores the hunt-type buttons.
function poolHasExact(pl, sx){return Object.keys(UH).some(k=>UH[k].pool===pl&&SX[k]===sx&&(pl!=='elk-yo'||S.yo))}
function pickSexPool(sp, sx){const all=poolsOf(sp).filter(pl=>PL[pl][1]!=='lottery');const exact=all.filter(pl=>poolHasExact(pl, sx));if(exact.includes(S.pl))return S.pl;return exact[0]||S.pl}
// Step 3 only offers hunt types that have the sex picked in step 2. Youth-only draws hide unless the hunter is a youth.
const uiPools=()=>poolsOf(S.sp).filter(pl=>(pl!=='elk-yo'||S.yo)&&(!S.sx||Object.keys(UH).some(k=>UH[k].pool==pl&&sexOk(SX[k]))));
const sxOne=()=>{if(!S.sx||!window.RWLong)return '';const w=RWLong.sexWords(S.sp);return S.sx=='M'?w.maleOne:S.sx=='F'?w.femaleOne:''};
function inScope(h){if(!sheepOK(h))return false;if(wide){if(h.sp!==S.sp)return false;if(h.pool==='elk-yo'&&!S.yo)return false;return true}return h.pool===S.pl}
const PT={bonus:'bonus points',pref:'preference points',lottery:'no points'};
const PSHORT={'elk-le':'Limited-entry bull','elk-yo':'Youth draw-only','elk-al':'Antlerless (cow)','deer-gen':'General-season buck','deer-le':'Limited-entry buck','deer-al':'Antlerless (doe)','pronghorn-le':'Limited-entry buck','pronghorn-al':'Doe','moose-oial':'Bull (once in a lifetime)','moose-al':'Antlerless','bison-oial':'Once in a lifetime','sheep-dbs':'Desert bighorn','sheep-rbs':'Rocky Mountain bighorn','goat-oial':'Once in a lifetime','deer-dh':'Dedicated Hunter','sheep-ewe':'Ewe (Rocky Mountain)','turkey-le':'Limited-entry spring','bear-le':'Limited-entry','crane-pp':'Permit draw (1 bird)','swan-pp':'Permit draw (1 bird)','sgrouse-pp':'Permit draw (2 birds)','stgrouse-pp':'Permit draw (2 birds)'};
const BIRD=new Set(['crane-pp','swan-pp','sgrouse-pp','stgrouse-pp']);   // crane / swan / grouse permit draws
// Legal methods: migratory birds (crane, swan) shotgun no larger than 10 gauge, crossbow or archery, nontoxic shot only for crane (pp. 33-34); upland game (grouse) archery, crossbow, shotgun or handgun (p. 34); falconry allowed with the permit (pp. 44, 67-68).
const BW={'crane-pp':'Shotgun (nontoxic shot), archery, crossbow or falconry','swan-pp':'Shotgun, archery, crossbow or falconry','sgrouse-pp':'Shotgun, archery, crossbow, handgun or falconry','stgrouse-pp':'Shotgun, archery, crossbow, handgun or falconry'};
const NOW=new Set(['turkey-le','bear-le',...BIRD]);   // every permit in these is any legal weapon: no weapon filter
const WN={'':'Any weapon',A:'Archery',M:'Muzzleloader',R:'Rifle (any legal weapon)'};
const wOK=h=>!S.w||NOW.has(h.pool)||h.w.includes(S.w);
const sumN=raw=>Object.values(raw||{}).reduce((a,x)=>a+x[0],0);
function odds(k){const h=UH[k],b=h.d[S.res];if(!b)return null;
 if(h.pt=='lottery')return S.yo?b.o[0]:null;
 const p=Math.min(S.pts,MAXP);let v=b.o[p];
 if(S.yo&&h.y&&h.y[S.res]){const y=h.y[S.res];if(h.ys){if(y.o[p]!=null)v=y.o[p]}else if(yOK(y)&&y.o[p]!=null)v=Math.max(v??0,y.o[p])}
 return v??null}
const verdict=v=>v>=.995?"YES, you'll draw":v>=.75?'LIKELY':v>=.25?'MAYBE':v>0?'LONG SHOT':'NOT THIS YEAR';
const pct=v=>{const r=Math.round(v*100);return v>0&&r==0?'under 1%':v<1&&r==100?'over 99%':r+'%'};
function tie(a,b){const d=RWUnit.sortNum(utUnits(a.k))-RWUnit.sortNum(utUnits(b.k));if(d)return d;const sa=String((UH[a.k].seas[0]||[])[0]||''),sb=String((UH[b.k].seas[0]||[])[0]||'');if(sa!==sb)return sa<sb?-1:1;return a.k.localeCompare(b.k)}
function histSide(){return S.yo?(S.res==='res'?'yres':'ynonres'):S.res}
const UTMON=['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function utWhen(iso){const p=String(iso||'').split('-');if(p.length<3)return '';const mon=UTMON[+p[1]]||p[1];return mon+' '+Number(p[2])+(p[0]==='2027'?', 2027':'')}
function utBucket(s){const name=s[2]||'', open=s[0]||'';
 if(/H\.A\.M/i.test(name))return 'hamss';
 if(/archery/i.test(name)&&/muzzle|shotgun/i.test(name))return 'multi';
 if(/archery/i.test(name))return 'archery';
 if(/muzzle/i.test(name))return open<'2026-10-15'?'earlyml':'lateml';
 if(/weapon|rifle/i.test(name))return 'rifle';
 return ''}
function utMatch(h){if(!S.sea)return true;return (h.seas||[]).some(s=>utBucket(s)===S.sea)}
function utDateLine(h){if(!h.seas||!h.seas.length)return 'Dates: see Utah DWR regulations';return '2026 dates: '+(h.seas||[]).map(s=>`${s[2]} ${utWhen(s[0])} to ${utWhen(s[1])}`).join('. ')}
function utSeaBar(){const items=[['','All'],['archery','Archery'],['earlyml','Early muzzleloader'],['rifle','Rifle'],['lateml','Late muzzleloader'],['hamss','HAMSS (handgun, archery, muzzleloader, shotgun or straight-walled rifle)'],['multi','Multi-weapon']];
 return `<div class="vbar" role="group" aria-label="Season">${items.map(([k,w])=>`<button type="button" class="vb${S.sea===k?' on':''}" data-sea="${k}">${w}</button>`).join('')}</div><p class="dq">2026 dates from the Utah Big Game Application Guidebook. Early muzzleloader opens before Oct 15. Late muzzleloader opens Oct 15 or later.</p>`}
function ranked(){const rows=Object.keys(UH).filter(k=>{const h=UH[k];if(!inScope(h))return false;if(h.cw&&!S.priv)return false;if(!wOK(h)||!sxOK(k)||!utMatch(h)||!RWUnit.hit(utUnits(k),S.unit))return false;const v=odds(k);return v!=null&&v>0})
 .map(k=>({k,v:odds(k)}));return RWDraw.byDraw(rows,row=>RWDraw.spanBand(row.k,histSide(),S.pts),row=>row.v,tie)}
function oddsAtPts(k,pts){const p=S.pts;S.pts=pts;try{return odds(k)}finally{S.pts=p}}
function rowMeasure(x){return RWDraw.measure(p=>oddsAtPts(x.k,p),S.pts)}
function rowsInOrder(r){if(S.ord!=='hard'&&S.ord!=='easy')return lsort(r);return RWDraw.order(r,S.ord,rowMeasure,tie)}
const pointsMatter=()=>PL[S.pl]&&PL[S.pl][1]!=='lottery';
const orderLine=fallback=>S.ord==='hard'?'Hardest to draw first.':S.ord==='easy'?'Easiest to draw first.':fallback;
const MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const dt=s=>{const [y,m,d]=s.split('-');return `${MO[+m-1]} ${+d}, ${y}`};
const wL=h=>{if(BIRD.has(h.pool))return (h.seas[0]?`${dt(h.seas[0][0]).replace(/, \d{4}$/,'')}–${dt(h.seas[0][1])} · `:'')+BW[h.pool];if(h.pool=='deer-dh')return 'All general deer seasons (archery, muzzleloader, any legal weapon)';const wn=[...new Set(h.wn.filter(x=>x!='No Weapon'))];
 if(h.sub)return h.sub+(wn.length?' · '+wn.join(', '):'');return h.cw?'CWMU (any legal weapon, CWMU dates)':h.ms?'Multi-season: '+wn.join(', '):wn.join(', ')};
const land=h=>h.pool=='stgrouse-pp'?'Mostly private land: get written landowner permission before you apply':BIRD.has(h.pool)?'Public draw. Residents and nonresidents share the permits. Check land access (private land needs written permission)':h.cw?(h.comb?'CWMU: private land. Residents and nonresidents can apply':'CWMU: private land, Utah residents only in the draw'):'Public draw. Check land access (private land needs written permission)';
function title(k){const h=UH[k];return `${h.pool=='elk-yo'?'<b class="yb">YOUTH ONLY</b> ':''}${h.sex?`<b class="sx">${h.sex}</b> · `:''}${h.name} · ${wL(h)}`}
const yTag=k=>{const h=UH[k];return S.yo&&h.y&&h.y[S.res]&&(h.ys||yOK(h.y[S.res]))?`<span class="fd ytag"><b>Youth permits set aside:</b> ${h.ys?'15%, in a separate youth drawing':BIRD.has(h.pool)?'15%':'20%, then back into the regular draw'}. Your odds use the 2026 youth draw.</span>`:''};
function succHTML(k,cls){const h=UH[k],x=h.hv;if(!x)return h.pool=='swan-pp'?`<div class="${cls}">${hsLab(k)}<b>Not published</b> <span>Utah DWR doesn't publish tundra swan hunter success</span></div>`:`<div class="${cls}">${hsLab(k)}<b>No data</b> <span>for hunter success (not in Utah DWR's 2025 harvest report)</span></div>`;
 if(!FP)return `<div class="${cls}">${hsLab(k)}${hdot(x[3])}<b>${HBW[hbk(x[3])]}</b> <span>${HBR[hbk(x[3])]} of hunters harvested ${hWhat(k)}</span>${hSrc(h.hs=='up'?'Utah DWR 2025–26 upland game report':'Utah DWR 2025 preliminary harvest report',null)}${ssn(x[1])}</div>`;
 return `<div class="${cls}">${hsLab(k)}<b>${Math.round(x[3])}%</b> <span>of hunters harvested ${hWhat(k)}</span>${hSrc(h.hs=='up'?'Utah DWR 2025–26 upland game report':'Utah DWR 2025 preliminary harvest report',x[1])}${ssn(x[1])}</div>`}
// What the harvest number counts: Utah DWR reports harvest per hunt, and each permit allows only the animal named on it
// (bull, buck, ram, antlerless), so the words follow the permit. Birds: hunters who took at least one bird.
const SPN={elk:'an elk',deer:'a deer',pronghorn:'a pronghorn',moose:'a moose',bison:'a bison',sheep:'a bighorn sheep',goat:'a mountain goat',bear:'a black bear',turkey:'a turkey',crane:'at least one sandhill crane',swan:'a tundra swan',sgrouse:'at least one greater sage-grouse',stgrouse:'at least one sharp-tailed grouse'};
const HN={elk:{M:'a bull elk',F:'an antlerless elk'},deer:{M:'a buck deer',F:'an antlerless deer'},pronghorn:{M:'a buck pronghorn',F:'an antlerless pronghorn'},moose:{M:'a bull moose',F:'an antlerless moose'},sheep:{M:'a bighorn ram',F:'a bighorn ewe'}};
function hWhat(k){const h=UH[k];if(h.pool=='sheep-dbs')return 'a desert bighorn ram';if(h.pool=='sheep-rbs')return 'a Rocky Mountain bighorn ram';return (HN[h.sp]||{})[SX[k]]||SPN[h.sp]||'one'}
const ptsWord=()=>{const t=UH&&PL[S.pl][1];return t=='lottery'?'':`${S.pts} ${t=='bonus'?'bonus':'preference'} point${S.pts==1?'':'s'}`};
function drawYear(){return window.RWSeason?RWSeason.maxYear(JSON.stringify(UT_META.src)):null}
function bandSeason(k){const draw=drawYear(),h=k&&UH[k];if(h&&h.pt=='lottery')return {y:draw,kind:'result'};return {y:draw==null?null:draw+1,kind:'estimate'}}
function verdictLine(v,k){if(v==null)return 'NO DATA';const s=bandSeason(k),word=verdict(v);return window.RWSeason?RWSeason.label(s.y,s.kind,word):word}
function oddsHTML(v,cls,k){const s=bandSeason(k);if(!FP)return `<div class="${cls} lk">${FPN}</div>`;const tail=s.kind=='result'?` (random draw, ${s.y})`:` with ${ptsWord()}`;return `<div class="${cls}"><b>${pct(v)}</b> <span>draw odds${tail}</span></div>`}
function fee(h){return S.yo&&h.fy?h.fy:h.fee}
const money=n=>n==null?'not offered':'$'+n.toLocaleString();
// ===== Over-the-counter (OTC) general-season bull elk permits: utah/otc.js =====
// Areas from Utah DWR's hunt boundary table; dates, caps and sale dates from the 2026 Utah Big Game Application Guidebook (pp. 7, 13, 15, 31);
// legal animals from the 2026 Field Regulations (p. 49). No draw and no points, so no verdicts. Shown with the limited-entry bull elk choice.
const OTCL=()=>typeof UT_OTC!='undefined'?UT_OTC:[];
const hasOTC=()=>S.pl=='elk-le'&&OTCL().length>0;
function otcOK(r){if(!hasOTC()||r.sp!=S.sp)return false;if(S.res=='res'?!r.res:!r.nr)return false;if(S.w&&r.w!=S.w)return false;if(!sexOk(r.sx||''))return false;return true}
function otcRows(){if(!hasOTC())return[];const o=[];OTCL().filter(otcOK).forEach(r=>r.u.forEach(u=>o.push({u:String(u.b),a:u,r})));
 const hv=x=>x.r.hb??-1;return o.sort((a,b)=>(S.so=='h'?hv(b)-hv(a):0)||a.a.n.localeCompare(b.a.n)||OTCL().indexOf(a.r)-OTCL().indexOf(b.r))}
const OWN={A:'Archery',R:'Any legal weapon (rifle)',M:'Muzzleloader'};
const oSea=r=>r.w=='A'?'Archery':r.sn=='Muzzleloader'?'Muzzleloader':r.sn.replace('Any legal weapon','Rifle (any legal weapon)');
const oAni=(r,a)=>r.w=='A'?(a.t=='any'?"Bull or antlerless elk (hunter's choice)":/^Book Cliffs/.test(a.n)?'Spike bull elk':'Spike bull or antlerless elk'):r.ty=='spike'?'Spike bull elk':'Any bull elk';
function otcHarv(r){const b=r.hb;return `<div class="fs"><span class="hsl">Harvest success · 2025</span>${b==null?"<b>No data</b> <span>Utah DWR has no 2025 harvest number for this permit</span>":`${hdot(b)}<b>${HBW[hbk(b)]}</b> <span>${HBR[hbk(b)]} of hunters harvested an elk</span>`}<span class="hsrc">Utah DWR 2025 preliminary harvest report · all areas on this permit together${r.w=='A'?' (reported for any bull units)':''}</span></div>`}
const otcDot=()=>`<i class="vdot" style="background:${MC.otc}"></i>`;
function otcLi(x,i){const r=x.r,a=x.a;
 return `<li><div class="oh" data-k="${r.k}" data-u="${x.u}"><span class="rk">${i+1}</span><span class="ft">${a.n} · ${oSea(r)} · ${oAni(r,a)}</span><span class="ov">${otcDot()}OVER THE COUNTER</span>`+
 `<span class="fd">Over the counter, no draw needed. Buy at a license agent, a DWR office or online at wildlife.utah.gov. Season ${a.d||r.d}, 2026.</span>`+
 `<span class="fd">Residents and nonresidents: $56 resident, $849 nonresident, plus a valid hunting or combination license. No bonus or preference points needed or used. On sale ${r.on}, 8 a.m. MDT. ${r.cap}${a.x?' '+a.x:''}</span>${otcHarv(r)}${(()=>{const b=RWLand.band('ut',RWLand.utKey([a.b]));return RWLand.extra({band:b,land:b,voice:'forecast',harvest:RWLand.harvestKind(r.hb),place:a.n,href:RWLand.pkgHref('../','ut',a.n,r.sp),cap:/no cap on permit numbers/i.test(r.cap||'')?30:null})})()}<span class="fk">Hunt number ${r.k} · ${gl('bg','pages 7, 13, 15 and 31')}</span></div></li>`}
function otcSec(o){if(!hasOTC())return'';const ns=S.on||25;
 return `<h3 id="otc" class="oth">Over the counter: no draw needed (${o.length})</h3><p class="dq">${o.length?`General-season bull elk permits aren't drawn and don't use points, so there are no odds. One row per hunt area the permit is valid in, ${S.so=='h'?'best harvest success first, then by area':'by area name'}. Multiseason spike bull and youth general-season elk permits are also sold over the counter (${gl('bg','page 15')}).`:'No over-the-counter permit matches these choices.'}</p>`+
  (o.length?`<ol class="fl otl">`+o.slice(0,ns).map(otcLi).join('')+'</ol>':'')+(o.length>ns?`<button class="btn o big2" id="omore">Show ${Math.min(25,o.length-ns)} more over-the-counter (${o.length-ns} left)</button>`:'')}
function otcTop(o){if(!hasOTC())return'';return `<p class="note otn"><b>No draw needed:</b> ${o.length?`${o.length} over-the-counter general-season bull elk hunt${o.length==1?'':'s'} match${o.length==1?'es':''} your choices (2026: archery from July 7, any bull from July 9, spike bull from July 16; $56 resident, $849 nonresident). <a href="#otc" class="otj">See them after the draw list</a>.`:'no over-the-counter general-season bull elk permit matches these choices.'} Source: ${gl('bg','pages 13 and 15')}.</p>`}
function utSide(){return S.yo?(S.res==='res'?'yres':'ynonres'):S.res}
function utKeys(){const out=[];for(const k in UH){const h=UH[k];if(!sheepOK(h)||h.pool!=S.pl||(h.cw&&!S.priv)||!wOK(h)||!sxOK(k)||!RWUnit.hit(utUnits(k),S.unit))continue;out.push(k)}return out}
function utNext(){return window.RWLong?RWLong.nextFromHistory(utKeys(),utSide(),S.pts,k=>UH[k].name):null}
function utRule(){const kind=PL[S.pl]&&PL[S.pl][1];if(!window.RWLong)return '';if(kind==='lottery')return RWLong.rules.utLottery;if(kind==='pref')return RWLong.rules.utPref;return RWLong.rules.utBonus}
function utOpts(member){return {points:S.pts,rule:utRule(),member:!!member,next:utNext()}}
function utCandidates(){return Object.keys(UH).filter(k=>{const h=UH[k];if(!inScope(h))return false;if(h.cw&&!S.priv)return false;return wOK(h)&&sxOK(k)&&utMatch(h)&&RWUnit.hit(utUnits(k),S.unit)})}
function utSpec(){const pointsOn=!!(PL[S.pl]&&PL[S.pl][1]!=='lottery');return {pointsOn,closest:pointsOn&&window.RWLong?RWLong.closestPoints(utCandidates(),(k,p)=>oddsAtPts(k,p)>0,MAXP):null,points:S.pts,seasonOn:!!(S.sea||S.w),altSex:window.RWLong?RWLong.altSex(S.sp,S.sx,sxAvail(S.sp)):''}}
function lsHead(rows,member,choiceN){if(window.RWLong)return RWLong.head(rows,RWLong.withZero(utOpts(member),choiceN,utSpec()));const n=rows.length;return n?`<h2 id="lt">${n} hunt${n==1?'':'s'} you can draw</h2>`:''}
function lsOrder(rows){if(!(window.RWLong&&RWLong.allLong(rows)))return rows;if(S.ord==='hard'||S.ord==='easy'||S.so==='h'||S.so==='land')return rows;return RWLong.bestFirst(rows)}
function showList(){const r=lsOrder(ranked()),oR=otcRows(),o=$('out');$('detail').hidden=true;o.hidden=false;if(M&&S.tab!='map'){M.remove();M=null}if(DM){DM.remove();DM=null}
 const pointBit=wide?`${S.pts} point${S.pts==1?'':'s'}`:(PL[S.pl][1]=='lottery'?'':ptsWord());
 const typeLabel=wide?(sxOne()?'all '+sxOne()+' hunts':'all hunt types'):PSHORT[S.pl];
 // Cows, Does, and Bulls set the sex and a hunt type whose name already says it.
 // Skip the extra male or female word in that case. Show me all, and a type that
 // does not name cow, doe, bull, buck, ram, ewe, or antlerless, still keep it.
 const sexBit=S.sx&&!/\b(cow|doe|bull|buck|ram|ewe|antlerless)\b/i.test(typeLabel||'')?' · '+SXN[S.sx].toLowerCase():'';
 const who=`${SK&&spName()==typeLabel?spName():spName()+' · '+typeLabel} · ${S.res=='res'?'Utah resident':'Out of state'}${pointBit?' · '+pointBit:''} · ${!wide&&NOW.has(S.pl)?'any legal weapon':WN[S.w].toLowerCase()}${sexBit}${S.yo?' · youth':''}`;
 const tabs=`<div class="tabs" role="tablist"><button role="tab" class="tb${S.tab=='list'?' on':''}" aria-selected="${S.tab=='list'}" data-tab="list">List</button><button role="tab" class="tb${S.tab=='map'?' on':''}" aria-selected="${S.tab=='map'}" data-tab="map">Map</button></div>`;
 const note=`<p class="note">Odds are estimates for 2027 from Utah DWR's 2026 draw (1st choice only) and Utah's draw rules; how we figure them is under each hunt. Odds above 0 and under 5% are long shots. Hunts with zero odds for your residency aren't shown${S.priv?'':', and CWMU (private land) hunts are hidden (turn them on under More options)'}. Not a guarantee. Always check the Utah DWR guidebook before you apply.</p>`;
 const yoOnly=S.pl=='elk-yo'&&!S.yo?'<p class="dq"><b>Youth only.</b> This hunt is for hunters 17 or younger on July 31. Turn on "Yes, youth" under More options.</p>':'';
 if(!paid()){if(M){M.remove();M=null}if(DM){DM.remove();DM=null}
  if(window.RWLong&&RWLong.allLong(r)){
    const best=RWLong.bestFirst(r);
    o.innerHTML=RWLong.banner(utOpts(false))+`<h2 id="lt">Long shots you could still draw</h2><p class="dq">${who}. Words only on the free page.</p>`+RWGate.unlock('../pricing.html')+`<ol class="fl">`+best.map((x,i)=>`<li><button class="fh" data-k="${x.k}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v,x.k)}</span><span class="fd">${utDateLine(UH[x.k])}</span><span class="fd">${land(UH[x.k])}</span>${yTag(x.k)}${oddsHTML(x.v,'fo',x.k)}${succHTML(x.k,'fs')}${typeof RWHy==='function'?RWHy(x.k,utSide(),S.pts):''}</button></li>`).join('')+`</ol>`+note;
    o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));return}
  const samples=RWGate.takePerUnit(r.filter(x=>isSample(x.k)),x=>UH[x.k]&&UH[x.k].name);
  o.innerHTML=(!r.length&&window.RWLong?RWLong.miss(RWLong.withZero({},0,utSpec())):'')+RWGate.freeShell({count:r.length,species:SP[S.sp].toLowerCase(),who:who+'.',pricing:'../pricing.html',sampleNote:'<b>Sample.</b> Manti and La Sal Mountains only, up to 3 hunts from each. This is not your whole list.',samplesHtml:samples.length?`<ol class="fl">`+samples.map((x,i)=>`<li><button class="fh" data-k="${x.k}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v,x.k)}</span><span class="fd">${utDateLine(UH[x.k])}</span><span class="fd">${land(UH[x.k])}</span>${yTag(x.k)}${oddsHTML(x.v,'fo',x.k)}${succHTML(x.k,'fs')}${typeof RWHy==='function'?RWHy(x.k,S.yo?(S.res==='res'?'yres':'ynonres'):S.res,S.pts):''}</button></li>`).join('')+'</ol>':''});
  o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));return}
 const ban=window.RWGate?RWGate.banner():'';
 if(S.tab=='map'){const mapLead=r.length?`${who}. Colored areas have at least one hunt you can draw; ${S.mc=='h'?'the color is the best harvest success':'the color is the best odds'} there.${hasOTC()?' Purple areas have no hunt to draw with your choices but sell an over-the-counter general-season bull elk permit (no draw).':''} Hunt areas can overlap, so smaller areas sit on top. Tap an area to see its hunts.`: `${who}. ${window.RWLong?RWLong.mapEmpty('areas'):'No areas are colored because no hunts match your choices.'}${oR.length?' Purple areas have no hunt to draw with your choices but sell an over-the-counter general-season bull elk permit (no draw).':''}`;o.innerHTML=ban+lsHead(r,true,r.length)+`${tabs}${mcBar()}<p class="dq">${mapLead}</p>${yoOnly}`+youthBox()+
  fpBox()+mapKey(['No hunt you can draw',`(other ${PSHORT[S.pl].toLowerCase()} areas, or only hunts with zero odds)`],.9)+
  mLab()+`<div id="map" class="gmap" aria-label="Map of Utah hunt boundaries"></div><div id="mpanel" class="mp" hidden aria-live="polite"></div>`+
  CRED+note+fpLine()+fbA('maps');wireTabs(o);drawMap(r);return}
 const rawList=rowsInOrder(r), base=lsOrder(window.RWTrophy?RWTrophy.refine(rawList):rawList);
 const list=window.RWLong?RWLong.applyVd(base,S.vd):base;
 const vbar=window.RWLong?RWLong.vBar(base,S.vd):'';
 const tNote=window.RWTrophy?RWTrophy.sortNote():'';
 o.innerHTML=ban+lsHead(list,true,r.length)+utSeaBar()+vbar+`${tabs}${sortBar()}${RWDraw.bar(S.ord,pointsMatter())}${window.RWTrophy?RWTrophy.bar(S.sp):''}<p class="dq">${who}. ${tNote||orderLine(sortTxt())} Tap a hunt for details. ${BIRD.has(S.pl)?(S.pl=='swan-pp'?'Utah DWR doesn\'t publish tundra swan hunter success.':`Hunter success is from Utah DWR's ${gl('up','2025–26 Upland Game and Turkey Annual Report')}.`):'Hunter success is from Utah DWR\'s 2025 preliminary harvest report.'}</p>${yoOnly}`+
  youthBox()+spNote()+xaNote()+
  (S.sp=='elk'&&!hasOTC()?`<p class="note"><b>No draw needed:</b> Utah sells general-season any bull and spike bull elk permits over the counter (2026: any bull from July 9, spike bull from July 16; $56 resident, $849 nonresident). Youth general-season elk permits are unlimited (from July 7). Source: <a href="https://wildlife.utah.gov/guidebooks/biggameapp.pdf">2026 Utah Big Game Application Guidebook</a>, pages 13 and 15.</p>`:otcTop(oR))+
  fpBox()+`<ol class="fl">`+list.slice(0,S.n).map((x,i)=>{const bits=RWLand.splitNext(utExtra(x.k,x.v));return `<li><button class="fh" data-k="${x.k}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v,x.k)}</span><span class="fd">${utDateLine(UH[x.k])}</span><span class="fd">${land(UH[x.k])}</span>${yTag(x.k)}${oddsHTML(x.v,'fo',x.k)}${succHTML(x.k,'fs')}${RWHy(x.k,S.yo?(S.res==='res'?'yres':'ynonres'):S.res,S.pts)}${window.RWTrophy?RWTrophy.chip(x.k):''}${bits.info}</button>${bits.next}</li>`}).join('')+`</ol>`+
  (list.length>S.n?`<button class="btn o big2" id="more">Show ${Math.min(25,list.length-S.n)} more (${list.length-S.n} left)</button>`:'')+
  (list.length||yoOnly||!r.length?'':(window.RWTrophy?RWTrophy.emptyNote(rawList.length,list.length):'')||(window.RWLong?RWLong.empty(utOpts(true)):'<p class="dq">No hunts you can draw with these choices.</p>'))+otcSec(oR)+note+`<p class="note">${RWLand.pageNote('ut')}</p>`+fpLine()+fbA('find');
 wireTabs(o);RWDraw.wire(o,v=>{S.ord=v;S.n=25;history.replaceState(st('list'),'',url());showList()});if(window.RWTrophy)RWTrophy.wire(o,()=>{S.n=25;history.replaceState(st('list'),'',url());showList()});if(window.RWLong)RWLong.wireVd(o,v=>{S.vd=v;S.n=25;history.replaceState(st('list'),'',url());showList()});o.querySelectorAll('[data-sea]').forEach(b=>b.onclick=()=>{S.sea=b.dataset.sea;S.vd='';S.n=25;history.replaceState(st('list'),'',url());showList()});o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));
 o.querySelectorAll('a.ygo').forEach(a=>a.onclick=e=>{e.preventDefault();S.pl=a.dataset.pl;S.sp=PL[S.pl][0];S.yo=1;S.n=25;sync();history.pushState(st('list'),'',url());showList();top2(o)});
 if($('more'))$('more').onclick=()=>{S.n+=25;history.replaceState(st('list'),'',url());showList()}
 if($('omore'))$('omore').onclick=()=>{S.on=(S.on||25)+25;showList()};o.querySelectorAll('a.otj').forEach(a=>a.onclick=e=>{e.preventDefault();top2($('otc'))})}
const G={bg:['https://wildlife.utah.gov/guidebooks/biggameapp.pdf','2026 Utah Big Game Application Guidebook'],al:['https://wildlife.utah.gov/guidebooks/antlerless_guidebook.pdf','2026 Utah Antlerless Application Guidebook'],
 tk:['https://wildlife.utah.gov/guidebooks/waterfowl-upland-game-turkey-guidebook.pdf','2026–27 Utah Waterfowl, Upland Game and Turkey Guidebook'],br:['https://wildlife.utah.gov/guidebooks/black-bear-cougar-furbearer-guidebook.pdf','2026 Utah Black Bear, Cougar and Furbearer Guidebook'],
 up:['https://wildlife.utah.gov/pdf/annual-reports/upland/2025-26.pdf','Utah Upland Game and Turkey Annual Report 2025–26']};
const gl=(g,pg)=>`<a href="${G[g][0]}">${G[g][1]}</a>${pg?', '+pg:''}`;
const ylink=(pl,txt)=>`<a href="?${new URLSearchParams({sp:PL[pl][0],pl,r:S.res,p:S.pts,kid:1})}#list" data-pl="${pl}" class="ygo">${txt}</a>`;
// Youth box: what a youth (17 or younger on July 31) can get for this species, with sources. Shown when "Yes, youth" is on.
function youthBox(){const sp=S.sp;let li=[];
 if(!S.yo){const yo=sp=='elk'||sp=='deer'||sp=='turkey'||S.pl.endsWith('-al')||BIRD.has(S.pl);return yo?`<p class="note ybox"><b>Hunting with a youth (17 or younger on July 31)?</b> Utah has youth-only and youth-reserved permits for ${SP[sp].toLowerCase()}. Turn on "Yes, youth" in step ${window.RWStepNo?RWStepNo('#ylbl',NOW.has(S.pl)?6:7):(NOW.has(S.pl)?6:7)} to see them.</p>`:''}
 if(sp=='elk'){const e=UH.EB1007,b=e&&e.d[S.res];if(b){const n=sumN(b.raw),d=Object.values(b.raw||{}).reduce((a,x)=>a+x[1],0);li.push(`<b>Youth only, by draw:</b> draw-only youth any bull/hunter's choice elk (EB1007), Sept. 12–22, 2026, on general-season any bull units. ${FP?`In 2026, ${d.toLocaleString()} of ${n.toLocaleString()} ${S.res=='res'?'resident':'nonresident'} youth applicants drew (${pct(d/n)}).`:`Your odds as a ${S.res=='res'?'resident':'nonresident'} youth: ${verdict(b.o[0])}.`} Random draw, no points. ${S.pl=='elk-yo'?'':ylink('elk-yo','See this hunt')} (${gl('bg','page 39')})`)}
  li.push(`<b>Youth only, no draw:</b> general-season youth elk permits are unlimited and sold over the counter from July 7, 2026 ($50 resident, $749 nonresident). Valid on any bull and spike units in the general seasons (${gl('bg','pages 13, 15 and 39')}).`);
  if(S.pl=='elk-al')li.push(`<b>Youth reserve:</b> 20% of antlerless elk permits are set aside for youth (${gl('al','page 4')}). Hunts below show your youth odds.`);
  if(S.pl=='elk-le')li.push('<b>Limited-entry bull elk</b> has no youth reserve. Youth draw with everyone else.')}
 if(sp=='deer'){li.push(`<b>Youth reserve:</b> 20% of general-season buck deer permits are set aside for youth, drawn by preference points. Youth who miss go back into the regular draw (Utah Admin. Rule R657-62-18; ${gl('bg','page 38')}). The same 20% applies to Dedicated Hunter and antlerless deer (${gl('al','page 4')}).`);
  li.push(`<b>Youth only, no draw:</b> youth archery buck deer permits are sold over the counter from July 7, 2026 and don't cost your general deer preference points (${gl('bg','pages 13 and 38')}).`);
  if(S.pl=='deer-le')li.push('<b>Limited-entry buck deer</b> has no youth reserve. Youth draw with everyone else.')}
 if(sp=='turkey'){li.push(`<b>Youth drawing:</b> 15% of limited-entry turkey permits are drawn in a separate youth drawing with bonus points. Youth are entered automatically by birth date (Utah Admin. Rule R657-62-25; ${gl('tk','page 28')}). Hunts below show your youth-drawing odds.`);
  li.push(`<b>Youth only, no draw:</b> a youth general-season turkey permit costs $25 (residents) from March 11, 2027 and includes the youth-only hunt April 30–May 2, 2027 (${gl('tk','pages 8, 13 and 25')}).`)}
 if(sp=='pronghorn')li.push(S.pl=='pronghorn-al'?`<b>Youth reserve:</b> 20% of doe pronghorn permits are set aside for youth (${gl('al','page 4')}). Hunts below show your youth odds.`:'<b>Limited-entry buck pronghorn</b> has no youth reserve. Youth draw with everyone else.');
 if(BIRD.has(S.pl)){li.push(`<b>Youth reserve:</b> 15% of each year's sandhill crane, tundra swan, greater sage-grouse and sharp-tailed grouse permits are reserved for youth (Utah Admin. Rules R657-62-21 and R657-62-22; ${gl('tk','page 20')}). Hunts below show your youth odds from the 2026 youth applicants.`);
  li.push(`<b>Apply alone or in a youth-only group:</b> a youth who applies in a group with an adult can't draw a youth permit. Up to four youth can apply together (${gl('tk','page 20')}).`)}
 if(!li.length)li.push(`${SP[sp]} has no youth-only or youth-reserved permits in Utah's 2026 drawings. Youth draw with everyone else, using the same points.`);
 return `<div class="note ybox"><p><b>Youth (17 or younger on July 31): what's available</b></p><ul>${li.map(x=>`<li>${x}</li>`).join('')}</ul></div>`}
const xaNote=()=>(S.sp=='deer'||S.sp=='elk')&&(!S.w||S.w=='A')?'<p class="note"><b>Extended archery:</b> if your archery buck deer or bull elk permit goes unfilled, Utah\'s extended archery hunts let you keep hunting with a bow in set areas on later dates, after a required online ethics course. It isn\'t a draw, so it\'s not in the odds above. <a href="extended-archery.html">Extended archery checklist</a>.</p>':'';
function spNote(){if(S.sp=='turkey')return `<p class="note"><b>2027 drawing:</b> apply Dec. 15, 2026 (8 a.m. MDT) through Dec. 29, 2026 (11 p.m.) at utahdraws.com. Results Jan. 7, 2027. Limited-entry season April 10–29, 2027. Residents and nonresidents draw for the same permits. Limited-entry and CWMU turkey hunts have no waiting period. <b>No draw needed:</b> spring general-season turkey permits go on sale March 11, 2027 ($40 resident, $175 nonresident) for the statewide season May 3–31, 2027. Legal turkey weapons: archery, crossbow or shotgun (${gl('tk','pages 8, 11, 25–28 and 35')}).</p>`;
 if(S.sp=='bear')return `<p class="note"><b>Separate drawing:</b> Utah's black bear draw is its own application. In 2026 it ran Feb. 10–24, with results March 5 (${gl('br','page 10')}). 2027 dates aren't published yet. <b>No draw needed:</b> harvest-objective bear permits go on sale over the counter (2026: March 10). Pursuit-only permits aren't listed here because they don't allow harvest. Cougar has no draw: you hunt it with a valid hunting license (${gl('br','pages 10, 12 and 31')}).</p>`;
 if(BIRD.has(S.pl)){const sw=S.pl=='swan-pp',cr=S.pl=='crane-pp';
  return `<p class="note"><b>Crane, swan and grouse drawing:</b> one application for all four birds at utahdraws.com. In 2026 it ran June 30 (8 a.m. MDT) to July 14 (11 p.m.), with results July 23 (${gl('tk','pages 8 and 19')}). 2027 dates aren't published yet. Preference points: the most points draw first; up to four hunters, residents and nonresidents, can apply as a group, and the group's points are averaged and rounded down (${gl('tk','pages 20–21')}). Residents and nonresidents share the same permits. Permit fee: ${sw||cr?'$40 resident, $175 nonresident':'none ($0)'}, plus the $10 resident / $21 nonresident application fee and a hunting license (${gl('tk','page 8')}).`+
  (sw?` <b>Tundra swan:</b> you must take the swan orientation course every year before you apply, even for a point. One swan per permit; you must check it in within 72 hours. The season closes early if 20 trumpeter swans are taken. You also need a HIP number and a federal duck stamp (${gl('tk','pages 10, 19, 30 and 67')}).`:
   cr?` <b>Sandhill crane:</b> one bird of either sex per permit. Nontoxic shot only. You also need a HIP number. Some WMAs and Bear River refuge are closed to crane hunting (${gl('tk','pages 10, 33 and 68')}).`:
   ` <b>${S.pl=='sgrouse-pp'?'Greater sage-grouse':'Sharp-tailed grouse'}:</b> two birds of either sex for the whole season, Sept. 26–Oct. 18, 2026.${S.pl=='stgrouse-pp'?' Both hunt areas are all or mostly private land. Get written landowner permission before you apply.':''} Legal methods: archery, crossbow, shotgun or handgun; falconers need the same permit (${gl('tk','pages 11, 34, 44 and 69')}).`)+`</p>`}
 if(S.pl=='deer-dh')return `<p class="note"><b>Dedicated Hunter Program:</b> a 3-year commitment on one general-season deer unit. You hunt all general deer seasons (archery, muzzleloader, any legal weapon) and may harvest a deer in 2 of the 3 years. You complete a wildlife conservation ethics course and at least 32 volunteer hours over the 3 years. You apply with Dedicated Hunter preference points, not general deer points (Utah Admin. Rule R657-38; ${gl('bg','page 37')}).</p>`;
 return ''}
const CRED='<p class="mapcred"><b>Hunt boundaries: Utah Division of Wildlife Resources.</b> Lines are simplified and approximate. Check the Utah DWR guidebook or the Utah Hunt Planner (hunt.utah.gov) for official boundaries before you apply or hunt.</p>';
// ===== Map (same brand palette and buckets as Colorado) =====
const MC={yes:'#263E2C',likely:'#6F7F4F',maybe:'#C4B28C',long:'#D2501F',none:'#E8E0D2',line:'#1E1E1C',bg:'#2A2D26',sel:'#E8E0D2',otc:'#6A4C93'};
// Over the counter: its own purple, outside both the draw-odds ramp and the harvest blues.
const otcKey=()=>hasOTC()?[{b:'otc',w:'Over the counter',d:'no hunt to draw here with your choices, but an over-the-counter general-season bull elk permit is sold (no draw)',st:fillSt(MC.otc,1)}]:[];
const VC=[[.995,MC.yes],[.75,MC.likely],[.25,MC.maybe],[.05,MC.long]];
const vcol=v=>v>0&&v<.05?MC.long:(VC.find(c=>v>=c[0])||[0,MC.none])[1];const KU='hunt area';
// ===== Map key =====
// Big swatches with the same verdict words as the hunt cards. The swatches are drawn the way the map draws them
// (same fill colors, same opacity over the map background, same cream outline), so the key matches what you see.
const KEYB=[['yes','Yes','sure to draw'],['likely','Likely',''],['maybe','Maybe',''],['long','Long shot','']];
const bucket=v=>v>=.995?'yes':v>=.75?'likely':v>=.25?'maybe':v>0?'long':'none';
// ===== Harvest success: sort the list and color the map by it =====
// Harvest success comes only from the agency's own harvest reports (the same number shown on each hunt): hunters who
// took an animal / hunters who hunted, as the agency reports it. A hunt with no official number shows "No data" and sorts last.
// Sorting and map color only reorder or recolor the same hunts you can draw (5% or better); they never add hunts.
function hsv(k){const x=UH[k].hv;return x?x[3]:null}
function hsY(k){return UH[k].hv?'2025':''}
function ssn(n){return n!=null&&n<30?`<span class="ssn">${FP?`Only ${n} hunter${n==1?'':'s'}, so this number`:'Fewer than 30 hunters, so this rating'} may not reflect a typical year.</span>`:''}
const hSrc=(s,n)=>`<span class="hsrc">${s}${n!=null?` · ${n.toLocaleString()} hunter${n==1?'':'s'}`:''}</span>`;
function hsLab(k){const y=hsY(k);return `<span class="hsl">Harvest success${y?' · '+y:''}</span>`}
function utBand(k){return RWLand.band('ut',RWLand.utKey(UH[k].b))}
let UT_UNL=null;
function utUnl(){if(UT_UNL)return UT_UNL;UT_UNL=new Set();if(typeof UT_OTC!=='undefined')for(const r of UT_OTC)if(/no cap on permit numbers/i.test(r.cap||''))for(const u of r.u)UT_UNL.add(String(u.b));return UT_UNL}
function utCap(h){const ids=(h.b||[]).map(String);return ids.length===1&&utUnl().has(ids[0])?30:null}
function utExtra(k,v){if(!paid())return '';const h=UH[k],b=utBand(k),hv=h.hv&&h.hv[3]!=null?h.hv[3]:null;
 return RWLand.extra({band:b,land:b,voice:'forecast',odds:RWLand.oddsKind(v),harvest:RWLand.harvestKind(hv),privateOnly:!b&&!!h.cw,place:h.name,href:RWLand.pkgHref('../','ut',h.name,h.sp),cap:utCap(h)})}
function lsort(r){if(S.so=='land')return [...r].sort((a,b)=>RWLand.rank(utBand(b.k))-RWLand.rank(utBand(a.k))||b.v-a.v||a.k.localeCompare(b.k));if(S.so!='h')return r;return [...r].sort((a,b)=>{const x=hsv(a.k),y=hsv(b.k);if((x==null)!=(y==null))return x==null?1:-1;return (y??0)-(x??0)||b.v-a.v||a.k.localeCompare(b.k)})}
function sortTxt(){if(S.so=='land')return 'Mostly public land first, then mixed, then mostly private. Hunts with no public-land band are last.';return S.so=='h'?(FP?'Best harvest success first; hunts with no official harvest number are last.':'Best harvest success first (High, Good, Fair, Low), then best odds; hunts with no official harvest number are last.'):'Best odds first, down to long shots.'}
function segB(id,attr,cur,opts){return `<div class="seg" id="${id}">`+opts.map(([v,t])=>`<button data-${attr}="${v}" class="${cur==v?'on':''}">${t}</button>`).join('')+'</div>'}
function sortBar(){return `<div class="sbar"><span class="lbl">What matters most to you?</span>${segB('soseg','so',S.so,[['','Draw odds'],['land','Public land'],['h','Harvest success']])}${S.so=='h'?`<p class="dq ssnote">${FP?'Numbers':'Ratings'} based on fewer than 30 hunters have a note under them.</p>`:''}</div>`}
function mcBar(){return `<div class="sbar"><span class="lbl">Color map by</span>${segB('mcseg','mc',S.mc,[['','Draw odds'],['h','Harvest success']])}</div>`}
// Harvest bands (words only, same ramp as the odds key): High 50%+, Good 30-49%, Fair 15-29%, Low under 15%, dark gray = no official number.
const HND='#666666';
function HB(){return [['hh','High',`50% or more of hunters harvested ${SPN[S.sp]||'one'}`,HC.hh],['hg','Good','30–49%',HC.hg],['hf','Fair','15–29%',HC.hf],['hl','Low','under 15%',HC.hl],['hn','No data','no official harvest number for these hunts',HND]]}
function hbk(p){return p==null?'hn':p>=50?'hh':p>=30?'hg':p>=15?'hf':'hl'}
function hcol(p){return HB().find(x=>x[0]==hbk(p))[3]}
function hBest(h){let m=null;for(const x of h){const p=hsv(x.k);if(p!=null&&(m==null||p>m))m=p}return m}
function ucol(h){return S.mc=='h'?hcol(hBest(h)):vcol(h[0].v)}
function ubk(h){return S.mc=='h'?hbk(hBest(h)):bucket(h[0].v)}
function hKey(noneW,noneOp){const it=HB().map(([b,w,d,c])=>({b,w,d,st:fillSt(c,1)}));it.push(...otcKey());it.push({b:'none',w:noneW[0],d:noneW[1],st:fillSt(MC.none,noneOp)});
 it.push({w:'Cream outline',d:`the ${KU} you tapped`,ring:1,st:`background:${MC.bg}`});
 it.push(...overlayKey());
 return keyHTML('mkey',`Map key: the color is the best harvest success (`+'Utah DWR 2025 harvest reports'+`) among the hunts you can draw in that ${KU}`,it)}
// Harvest map colors: their own blue family so a harvest map can't be mistaken for draw odds (greens/tan/orange).
// Sequential light-to-dark blues stay ordered for red-green color blindness; Low is pale blue-gray, not the tan "no hunt" fill.
const HC={hh:'#08306B',hg:'#2171B5',hf:'#6BAED6',hl:'#B7CDE3'};
const hdot=p=>`<i class="vdot" style="background:${hcol(p)}"></i>`;
const HBW={hh:'High',hg:'Good',hf:'Fair',hl:'Low',hn:'No data'};
const HBR={hh:'50% or more',hg:'30–49%',hf:'15–29%',hl:'Under 15%',hn:''};
const hpv=p=>p==null?'No data':FP?Math.round(p)+'%':HBW[hbk(p)];
function uLead(h,V){if(S.mc!='h')return `best odds: ${vdot(h[0].v)}<b>${V(h[0].v)}</b>`;const p=hBest(h);
 return `best harvest success: ${hdot(p)}<b>${hpv(p)}</b>${p==null||!FP?'':' ('+HBW[hbk(p)]+')'} · best odds: ${vdot(h[0].v)}${V(h[0].v)}`}
const hLi=k=>{if(S.mc!='h')return '';const p=hsv(k);return `Harvest ${p==null?'no data':hpv(p)} · `};
function mLab(){return S.mc=='h'?'<p class="mlab mlh">Map colored by <b>harvest success</b> (blues), not draw odds.</p>':'<p class="mlab">Map colored by <b>draw odds</b>.</p>'}
function hCtl(m){if(S.mc!='h')return;const c=L.control({position:'topright'});c.onAdd=()=>{const d=L.DomUtil.create('div','hctl');d.textContent='Harvest success';return d};c.addTo(m)}
function hPop(h){if(S.mc!='h')return '';const p=hBest(h);return ` · best harvest success: <b>${hpv(p)}</b>`}
function wireSM(o){o.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{S.so=b.dataset.so;history.replaceState(st('list'),'',url());showList()});
 o.querySelectorAll('[data-mc]').forEach(b=>b.onclick=()=>{S.mc=b.dataset.mc;S.mu=null;history.replaceState(st('list'),'',url());showList()})}
const vword=v=>({yes:'Yes',likely:'Likely',maybe:'Maybe',long:'Long shot',none:'Under 5%'})[bucket(v)];
const fillSt=(c,op)=>{const n=parseInt(c.slice(1),16),rgb=[n>>16,n>>8&255,n&255].join(',');return op>=1?`background:${c}`:`background:linear-gradient(rgba(${rgb},${op}),rgba(${rgb},${op})),${MC.bg}`};
function keyHTML(id,title,items){return `<div class="mkey" id="${id}" role="group" aria-label="${title}"><p class="mkh">${title}</p><ul>`+
 items.map(x=>`<li${x.b?` data-b="${x.b}"`:''}${x.cls?` class="${x.cls}"`:''}><i class="sw${x.ring?' ring':''}${x.dash?' dash':''}" style="${x.st||''}" aria-hidden="true"></i><span class="mkt"><b>${x.w}</b>${x.d?` <span class="mkd">${x.d}</span>`:''}<span class="mkn"></span></span></li>`).join('')+'</ul></div>'}
// Statewide map key. noneW: what the light color means on this map; noneOp: its fill opacity there.
function mapKey(noneW,noneOp){if(S.mc=='h')return hKey(noneW,noneOp);const it=KEYB.map(([b,w,d])=>({b,w,d,st:fillSt(MC[b],1)}));
 it.push(...otcKey());it.push({b:'none',w:noneW[0],d:noneW[1],st:fillSt(MC.none,noneOp)});
 it.push({w:'Cream outline',d:`the ${KU} you tapped${S.ol?`, and the ${KU}s of the hunt you came from`:''}`,ring:1,st:`background:${MC.bg}`});
 it.push(...overlayKey());
 return keyHTML('mkey',`Map key: the color is your best odds in that ${KU}`,it)}
// After the map draws: how many units are in each color. A color with none says so, so a missing color isn't a mystery.
function fillKey(cnt){document.querySelectorAll('#mkey li[data-b]').forEach(li=>{const n=cnt[li.dataset.b]||0,s=li.querySelector('.mkn');
 li.classList.toggle('zero',!n);s.textContent=n?` · ${n} ${KU}${n==1?'':'s'}`:li.dataset.b=='none'?` · none`:` · none on this map with your choices`});
 window.__KEY=cnt}
// Selected-hunt map: this hunt's units in its color (cream border), every other unit dimmed.
function huntKey(v,dimOp,thisW,other,dash){return keyHTML('hkey','Map key',[
 {w:thisW,d:v>=.05?`your odds: ${vword(v)}`:'your odds: under 5% (shown in the light color)',st:fillSt(v>=.05?vcol(v):MC.none,1)+`;border:3px solid ${MC.sel}`},
 {w:other,d:'dimmed: not part of this hunt',st:fillSt(MC.none,dimOp)},
 ...(dash?[{w:'Dashed line',d:'extended archery area. It does not change the unit color.',dash:1}]:[])])}

const vdot=v=>`<i class="vdot" style="background:${vcol(v)}"></i>`;
function halo(m,ls){const g=L.layerGroup().addTo(m);ls.forEach(l=>{g.addLayer(L.geoJSON(l.feature,{interactive:false,style:{fill:false,color:MC.line,weight:7}}));g.addLayer(L.geoJSON(l.feature,{interactive:false,style:{fill:false,color:MC.sel,weight:3}}))});return g}
let M=null,GJ=null,DM=null;
function wireTabs(o){wireSM(o);o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(S.tab==b.dataset.tab)return;S.tab=b.dataset.tab;S.mv=null;S.mu=null;S.ol=null;history.pushState(st('list'),'',url());showList();top2($('out'))})}
const loadJS=src=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
async function ensureMap(){if(!window.L){const c=document.createElement('link');c.rel='stylesheet';c.href='../find/vendor/leaflet.css';document.head.appendChild(c);await loadJS('../find/vendor/leaflet.js')}
 if(!window.topojson)await loadJS('../find/vendor/topojson-client.min.js');if(!GJ){const t=await(await fetch('bnd.json')).json();GJ=topojson.feature(t,t.objects[Object.keys(t.objects)[0]]);GJ.features.sort((a,b)=>b.properties.a-a.properties.a)}}
const bname=u=>{const f=GJ&&GJ.features.find(f=>f.properties.u==u);return f?f.properties.n:'Hunt area'};
// An extended-archery boundary sits inside a regular unit and used to paint a second color on top.
// It is not a fill. A dashed line is drawn when Archery is selected, or when that hunt is the one you opened.
function isExtendedHunt(h){return /extended archery/i.test(h&&h.name||'')}
function overlayIds(){
  const ids=new Set(), plain=new Set();
  for(const h of Object.values(UH)){
    if(h.pool!==S.pl||(h.cw&&!S.priv))continue;
    const dest=isExtendedHunt(h)?ids:plain;
    (h.b||[]).forEach(u=>dest.add(String(u)));
  }
  for(const u of plain)ids.delete(u);
  return ids;
}
function showDash(){const ov=overlayIds();if(!ov.size)return false;if(S.w==='A')return true;return !!(S.ol&&S.ol.some(id=>ov.has(String(id))))}
function overlayKey(){if(!overlayIds().size)return [];
 return [{w:'Dashed line', d:showDash()?'extended archery area. It does not change the unit color.':'extended archery area. Choose Archery to see it. It does not change the unit color.', dash:1}];
}
function byUnit(r){const m={};r.forEach(x=>UH[x.k].b.forEach(u=>{u=String(u);(m[u]=m[u]||[]).push(x)}));return m}
const poolB=()=>{const s=new Set();Object.values(UH).forEach(h=>{if(h.pool==S.pl&&(!h.cw||S.priv))h.b.forEach(u=>s.add(String(u)))});return s};
function otcPop(u,oh){return oh&&oh.length?`<p class="mps">Over the counter here (no draw): ${oh.length} permit${oh.length==1?'':'s'}</p><ul>`+oh.map(x=>`<li><div class="mh mo">${otcDot()}<b>Over the counter</b> · ${oSea(x.r)} · ${oAni(x.r,x.a)}<span>Season ${x.a.d||x.r.d} · hunt number ${x.r.k}</span></div></li>`).join('')+'</ul>':''}
function popHTML(u,h,oh){if(!h||!h.length)return `<div class="mp"><p class="mpt">${bname(u)} · ${otcDot()}<b>Over the counter</b></p><p class="mps">No hunt you can draw here with your choices.</p>${otcPop(u,oh)}</div>`;return `<div class="mp"><p class="mpt">${bname(u)} · ${uLead(h,verdict)}</p><p class="mps">${h.length} hunt${h.length==1?'':'s'} you can draw here</p><ul>`+h.map(x=>{const d=UH[x.k];
 return `<li><button class="mh" data-k="${x.k}">${vdot(x.v)}<b>${x.k}</b> · ${verdict(x.v)}${FP?' · '+pct(x.v):''}<span>${hLi(x.k)}${d.sex?d.sex+' · ':''}${d.name} · ${wL(d)}</span></button></li>`}).join('')+'</ul>'+otcPop(u,oh)+'</div>'}
let SEL=null,PY=null;
let OU={};
function pick(u,h,l){if(SEL)SEL.remove();SEL=halo(M,[l]);S.mu=String(u);const pn=$('mpanel');pn.hidden=false;pn.innerHTML=popHTML(u,h,OU[String(u)]);pn.querySelectorAll('.mh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));
 const s0=history.state;if(s0&&s0.v=='list')history.replaceState(st('list'),'',url())}
async function drawMap(r){SEL=null;const el=$('map');if(!el)return;try{await ensureMap()}catch(e){el.innerHTML='<p class="dq">The map could not load. Use the List tab.</p>';return}
 if(!el.isConnected)return;if(M){M.remove();M=null}
 M=L.map(el,{zoomSnap:.25,minZoom:5.5,maxZoom:11,scrollWheelZoom:false,tap:true});window.__UT.map=M;hCtl(M);
 M.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Hunt boundaries: Utah Division of Wildlife Resources');
 const bu=byUnit(r),pb=poolB(),ov=overlayIds(),cnt={hl:0,otc:0};OU={};otcRows().forEach(x=>{(OU[x.u]=OU[x.u]||[]).push(x)});
 const oo=u=>!bu[u]&&OU[String(u)];   // OTC color only where there is no hunt to draw with these choices
 const fc={type:'FeatureCollection',features:GJ.features.filter(f=>{const u=String(f.properties.u);if(ov.has(u))return false;return pb.has(u)||OU[u]})};
 const ly=L.geoJSON(fc,{style:f=>{const u=f.properties.u,h=bu[u];return RWMap.fillStyle({hunt:h,otc:!!oo(u),fill:h?ucol(h):null,otcColor:MC.otc,none:MC.none,line:MC.sel,harvest:S.mc=='h',odds:h?h[0].v:null})},
  onEachFeature:(f,l)=>{const u=f.properties.u,h=bu[u];if(!h&&!oo(u)){l.options.interactive=false;return}if(h)cnt.hl++;else cnt.otc++;
   l.bindTooltip(f.properties.n,{sticky:true,direction:'top'});l.on('click',()=>{pick(u,h,l);const pn=$('mpanel'),b=pn.getBoundingClientRect();if(b.top>innerHeight-80)scrollBy({top:b.top-innerHeight*.45,behavior:'instant'})})}}).addTo(M);
 ly.eachLayer(l=>{if(oo(l.feature.properties.u))l.bringToFront()});ly.eachLayer(l=>{if(bu[l.feature.properties.u])l.bringToFront()});
 let dashLy=null;
 if(showDash()){const of={type:'FeatureCollection',features:GJ.features.filter(f=>ov.has(String(f.properties.u)))};
  dashLy=L.geoJSON(of,{style:()=>RWMap.overlayStyle(MC.sel), onEachFeature:(f,l)=>{const u=String(f.properties.u),h=bu[u];l.bindTooltip(f.properties.n,{sticky:true,direction:'top'});if(h)l.on('click',()=>{pick(u,h,l);const pn=$('mpanel'),b=pn.getBoundingClientRect();if(b.top>innerHeight-80)scrollBy({top:b.top-innerHeight*.45,behavior:'instant'})})}}).addTo(M)}
 {const kc={},seen=new Set();fc.features.forEach(f=>{const u=String(f.properties.u);if(seen.has(u))return;seen.add(u);const h=bu[f.properties.u];const b=h?ubk(h):oo(f.properties.u)?'otc':'none';kc[b]=(kc[b]||0)+1});fillKey(kc)}
 window.__UT.hl=cnt.hl;window.__UT.otcU=cnt.otc;const all=L.geoJSON(GJ);M.setMaxBounds(all.getBounds().pad(.3));
 if(S.mv)M.setView([S.mv[0],S.mv[1]],S.mv[2]);else M.fitBounds(all.getBounds(),{padding:[4,4]});
 if(S.ol){const g=[];ly.eachLayer(l=>{if(S.ol.includes(String(l.feature.properties.u)))g.push(l)});if(dashLy)dashLy.eachLayer(l=>{if(S.ol.includes(String(l.feature.properties.u)))g.push(l)});halo(M,g);window.__UT.ol=g.length;if(g.length&&!S.mv)M.fitBounds(L.featureGroup(g).getBounds().pad(.6),{maxZoom:9})}
 if(S.mu!=null)ly.eachLayer(l=>{if(String(l.feature.properties.u)==String(S.mu)&&(bu[S.mu]||OU[S.mu]))pick(S.mu,bu[S.mu],l)});if(PY!=null){const y=PY;PY=null;requestAnimationFrame(()=>scrollTo(0,y))}
 M.on('moveend',()=>{const c=M.getCenter();S.mv=[+c.lat.toFixed(4),+c.lng.toFixed(4),M.getZoom()];const s0=history.state;if(s0&&s0.v=='list')history.replaceState(st('list'),'',url())})}
function qy(h){const y=(h.yq||[0,0])[S.res=='res'?0:1];return y>0?`, ${y.toLocaleString()} of them set aside for youth`:''}
function qt(h,b){const y=(h.yq||[0,0])[S.res=='res'?0:1],who=S.res=='res'?'residents':'nonresidents';return `2026 permits for ${who}: ${b.q.toLocaleString()}`+(y>0?`, including ${y.toLocaleString()} set aside for youth hunters (${(b.q-y).toLocaleString()} for adults). <span class="yq">Utah's draw-odds page may list only the adult share (${(b.q-y).toLocaleString()}) as the quota; both numbers are Utah DWR's.</span> `:'. ')}
function yTbl(h){const y=S.yo&&h.y&&h.y[S.res];if(!y||!sumN(y.raw))return '';const rows=Object.entries(y.raw).map(([p,x])=>[+p,x]).sort((a,c)=>c[0]-a[0]);
 return `<h3>2026 youth draw at your residency (1st choice, Utah DWR)</h3><table class="dt ydt"><tr><th>Points</th><th>Applied</th><th>Drew</th></tr>`+rows.map(([p,x])=>`<tr${p==S.pts?' class="on"':''}><td>${p}</td><td>${x[0].toLocaleString()}</td><td>${x[1].toLocaleString()}</td></tr>`).join('')+'</table>'+
 `<p class="note">${h.ys?`Youth drawing: ${y.q} permits (${y.mp} top-points, ${y.rg} random), drawn with bonus points among youth only (Utah Admin. Rule R657-62-25). Youth odds use only this drawing.`:`Youth permits reserved${h.comb?' (shared by residents and nonresidents)':' for '+(S.res=='res'?'residents':'nonresidents')}: ${((h.yq||[0,0])[S.res=='res'?0:1]).toLocaleString()}. Applied counts every youth who applied at that point level, including youth who didn't draw (Utah DWR lists those in the regular rows). ${BIRD.has(h.pool)?'Your':'Youth who miss go back into the regular draw, so your'} youth odds are the higher of the youth and regular estimates${sumN(y.raw)<10?' (fewer than 10 youth applied in 2026, so we use the regular estimate)':''}.`} Source: <a href="https://utahdraws.com/drawodds">Utah DWR draw odds, 2026</a>.</p>`}
function how(h){const t=how0(h);return FP?t:t.replace(' The table below is the actual 2026 draw.','').replace(' Your odds above are the share of 2026 applicants who drew.',' Your odds above come from the share of 2026 applicants who drew.')}
function how0(h){if(h.pt=='bonus')return `<p class="how"><b>How Utah draws this hunt (bonus points):</b> half of the permits are reserved for the applicants with the most bonus points. The other half are drawn at random among everyone left, and you get one random number for applying plus one for each bonus point, so points help in both halves (Utah Admin. Rule R657-62-8). Your odds above are a 2027 estimate. We replay that rule with the 2026 permit numbers two ways: on Utah DWR's 2026 applicants as they were, and with everyone who didn't draw moved up one point (point creep). We show the lower of the two. The table below is the actual 2026 draw.</p>`;
 if(h.pt=='pref')return `<p class="how"><b>How Utah draws this hunt (preference points):</b> permits go to the applicants with the most preference points first, with ties broken at random (Utah Admin. Rule R657-62-9). Your odds above are a 2027 estimate. We hand out the 2026 number of permits by points two ways: to Utah DWR's 2026 first-choice applicants as they were, and with everyone who didn't draw moved up one point (point creep). We show the lower of the two. Lifetime license holders, who are drawn first, are left out. The table below is the actual 2026 draw.</p>`;
 return `<p class="how"><b>How Utah draws this hunt:</b> a straight random draw among youth applicants. Points aren't used. Your odds above are the share of 2026 applicants who drew.</p>`}
function showDetail(k){if(!paid()&&!isSample(k)){showList();return}const h=UH[k],v=odds(k),o=$('detail');$('out').hidden=true;o.hidden=false;const b=h.d[S.res];
 let lad='',sure='',tbl='';
 if(!paid()){tbl=window.RWTags?RWTags.locked('../pricing.html'):`<p class="note fpx">Who applied and who drew, by point level, is in the Research Pass.</p>`}
 else if(!FP||!b||!b.raw){tbl=window.RWTags?RWTags.missing('The Utah file on this page has a band for each point level. It does not list how many people applied or drew.'):''}
 else if(h.pt!='lottery'){const mx=Math.min(MAXP,Math.max(S.pts,...Object.keys(b.raw).map(Number),0)+2);const ks=[...Array(mx+1).keys()];
  lad=`<p class="lh">Odds by points (2027 estimate)</p><div class="lad">`+ks.map(n=>{const z=b.o[n];return `<div class="lr${n==Math.min(S.pts,MAXP)?' on':''}"><span class="ln">${n} pts</span><span class="lb"><i style="width:${z==null?0:Math.max(Math.round(z*100),1)}%"></i></span><span class="lz">${z==null?'no data':pct(z)}</span></div>`}).join('')+'</div>';
  const s=b.o.findIndex(z=>z!=null&&z>=.995);sure=`<p class="dq"><b>${s>=0?`Our 2027 estimate: about ${s} point${s==1?'':'s'} to be sure to draw.`:'No point level is a sure draw in our 2027 estimate.'}</b>${h.pt=='bonus'&&s>0?' Below that, you are in the random half, where each point is one more random number.':''}</p>`;
  const rows=Object.entries(b.raw).map(([p,x])=>[+p,x]).sort((a,c)=>c[0]-a[0]);
  const howOf=x=>h.pt=='bonus'?(x[2]&&x[3]?'Points and random':x[3]&&!x[2]?'Random':x[2]?'Points':''):'Points';
  const topPts=rows.filter(([,x])=>h.pt=='bonus'?x[2]>0:x[1]>0).map(([p])=>p);
  const topMin=topPts.length?Math.min(...topPts):null;
  const went=h.pt=='bonus'
    ?(topMin==null?'The top-points half did not issue a tag in this table.':`The top-points half went to hunters with ${topMin} or more points.`)+(rows.some(([,x])=>x[3]>0)?' Some other tags went at random.':'')
    :(topMin==null?'Nobody in this table drew.':`Hunters who drew had ${topMin} or more points.`);
  tbl=`<h3>Where the tags went (2026)</h3><p class="dq">${went} This is the 2026 draw. A 2025 point-by-point count is not in this file.</p><table class="dt"><tr><th>Points</th><th>Applied</th><th>Drew</th><th>How</th></tr>`+rows.map(([p,x])=>`<tr${p==S.pts?' class="on"':''}><td>${p}</td><td>${x[0].toLocaleString()}</td><td>${x[1].toLocaleString()}</td><td>${howOf(x)}</td></tr>`).join('')+'</table>'+
   `<p class="note">${Object.values(b.raw).some(x=>x[4])?`Includes ${Object.values(b.raw).reduce((a,x)=>a+x[4],0)} lifetime license holders, who are drawn first. `:''}${h.qa?`Utah DWR's 2026 draw-odds page for this unit lists a total quota of ${h.qt.toLocaleString()} (shared with general-season buck deer), ${h.adh.toLocaleString()} active Dedicated Hunters already enrolled, and ${h.dp.toLocaleString()} first-choice Dedicated Hunter permits drawn by adults (${h.dy} by youth). It doesn't list a separate permit number set aside for new Dedicated Hunters. `:h.comb?`Residents and nonresidents draw for the same 2026 permits: ${h.qt.toLocaleString()} in total, ${b.q.toLocaleString()} for adults${h.pt=='bonus'?` (${b.mp} top-points, ${b.rg} random)`:''} plus ${(h.y&&h.y.res?h.y.res.q:0).toLocaleString()} ${h.ys?'in the youth drawing':'set aside for youth (youth who miss go back into the regular draw)'}. Your odds use residents and nonresidents together; this table shows the ${S.res=='res'?'resident':'nonresident'} applicants. `:h.pt=='bonus'?`2026 permits for ${S.res=='res'?'residents':'nonresidents'}: ${b.q} (${b.mp} top-points, ${b.rg} random). `:qt(h,b)}Source: <a href="https://utahdraws.com/drawodds">Utah DWR draw odds, 2026</a>.</p>`+yTbl(h)}
 else if(b){const n=sumN(b.raw),d=Object.values(b.raw).reduce((a,x)=>a+x[1],0);tbl=`<h3>2026 draw (Utah DWR)</h3><p class="dq">${d.toLocaleString()} of ${n.toLocaleString()} ${S.res=='res'?'resident':'nonresident'} applicants drew (${b.q} permits)${qy(h)}. Source: <a href="https://utahdraws.com/drawodds">Utah DWR draw odds, 2026</a>.</p>`}
 const f=fee(h),ss=h.seas.map(s=>`<div class="yr"><b>${dt(s[0])} – ${dt(s[1])}</b><span>${s[2]}</span></div>`).join('');
 const bk=S.tab=='map'?'← Back to my map':'← Back to my list';if(M){M.remove();M=null}if(DM){DM.remove();DM=null}
 o.innerHTML=`<button class="btn big2" id="back">${bk}</button>
 <div class="yo"><p class="yt">Your odds</p><p class="tg">${title(k)}</p><div class="vd">${vdot(v??0)}${verdictLine(v,k)}</div>${RWHy(k,S.yo?(S.res==='res'?'yres':'ynonres'):S.res,S.pts)}${v==null?'':oddsHTML(v,'fo',k)}${sure}${succHTML(k,'fs')}${window.RWTrophy?RWTrophy.block(k):''}${RWQuota.html('ut',k,FP)}${utExtra(k,v)}${h.hs=='up'?`<p class="note hvn">Hunter success comes from the ${gl('up','pages 48, 50 and 52')} (2025 season; hunters who took at least one bird).</p>`:h.pool=='swan-pp'?'<p class="note hvn">Utah DWR requires a harvest report for every tundra swan permit but doesn\'t publish hunter success for this hunt.</p>':'<p class="note hvn">Hunter success comes from Utah DWR\'s <a href="https://wildlife.utah.gov/biggame/reports">2025 preliminary harvest report</a>. Utah DWR may revise these numbers in the final report.</p>'}<p class="dq">${land(h)}</p></div>${['deer-dh','turkey-le','bear-le'].includes(h.pool)||BIRD.has(h.pool)?spNote():''}${how(h)}${lad}${tbl}
 ${FP&&h.h25?`<h3>2025 draw (1st choice, Utah DWR)</h3><div class="yr"><b>Residents</b><span>${h.h25[1]} drew of ${h.h25[0].toLocaleString()} applied</span></div><div class="yr"><b>Nonresidents</b><span>${h.h25[3]} drew of ${h.h25[2].toLocaleString()} applied</span></div><p class="note">Source: Utah DWR 2025 drawing odds reports (<a href="https://wildlife.utah.gov/biggame/odds">wildlife.utah.gov/biggame/odds</a>).</p>`:''}
 <h3>2026 season</h3>${ss||'<p class="dq">See the Utah DWR guidebook.</p>'}
 ${f&&BIRD.has(h.pool)&&!f[0]&&!f[1]?`<h3>Permit fee (2026–27)</h3><p class="dq">No permit fee ($0). You pay only the $${h.af[0]} resident / $${h.af[1]} nonresident application fee, plus a hunting license. Source: ${gl('tk','page 8')}.</p>`:f?`<h3>Permit fee (${h.fs=='tk'||h.fs=='wf'?'2026–27':'2026'})</h3><div class="yr"><b>Resident</b><span>${money(f[0])}</span></div><div class="yr"><b>Nonresident</b><span>${f[1]==null&&h.cw?"CWMU operator only":money(f[1])}</span></div><p class="note">Plus a $10 resident / $21 nonresident application fee and a hunting license.${h.cw&&h.pool=='deer-le'?' Premium CWMU buck deer permits are $185 resident / $1,398 nonresident.':''}${h.cw&&f[1]==null?' Nonresidents can get CWMU permits only through the CWMU operator.':''} ${h.fy?` Youth: ${money(h.fy[0])} resident, ${money(h.fy[1])} nonresident.`:''} Source: ${h.fs=='al'?gl('al','hunt tables'):h.fs=='tk'||h.fs=='wf'?gl('tk','page 8'):h.fs=='br'?gl('br','hunt tables'):h.pool=='deer-dh'?gl('bg','page 47'):gl('bg','pages 15–16')}.</p>`:''}
 <h3>Where this hunt is</h3>${huntKey(v??0,.35,`This hunt's area${(h.b||[]).length>1?'s':''} (named on the map)`,`Other ${PSHORT[h.pool].toLowerCase()} hunt areas`,isExtendedHunt(h))}<div id="dmap" class="gmap dm" aria-label="Map of this hunt's boundary"></div>${CRED}
 <p><button class="btn o" id="vsm">View on statewide map</button> <a class="btn o" href="${h.map}" target="_blank" rel="noopener">Official boundary (Utah Hunt Planner)</a></p>
 <p class="note">Hunt number <b>${k}</b>. Estimates from Utah DWR's past draw and harvest reports, not a guarantee. Check the Utah DWR guidebook before you apply.</p>
 ${fbA('find')}<button class="btn big2" id="back2">${bk}</button>`;
 $('back').onclick=$('back2').onclick=goBack;$('vsm').onclick=()=>{S.tab='map';S.mv=null;S.mu=null;S.ol=h.b.map(String);history.pushState(st('list'),'',url());showList();top2($('out'))};
 drawDetailMap(k);top2(o)}
async function drawDetailMap(k){const el=$('dmap');try{await ensureMap()}catch(e){el.innerHTML='<p class="dq">The map could not load.</p>';return}if(!el.isConnected)return;if(DM){DM.remove();DM=null}
 const us=new Set(UH[k].b.map(String)),pb=poolB(),ov=overlayIds(),extended=isExtendedHunt(UH[k]);DM=L.map(el,{zoomSnap:.25,minZoom:5.5,maxZoom:11,scrollWheelZoom:false,dragging:!L.Browser.mobile,tap:false});window.__UT.dmap=DM;
 DM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Hunt boundaries: Utah Division of Wildlife Resources');
 const on=[],v=odds(k)??0;const fc={type:'FeatureCollection',features:GJ.features.filter(f=>{const u=String(f.properties.u);if(ov.has(u))return false;return pb.has(u)||us.has(u)})};
 L.geoJSON(fc,{interactive:false,style:f=>RWMap.detailStyle(us.has(String(f.properties.u)),us.has(String(f.properties.u))?vcol(v):MC.none,MC.sel),
  onEachFeature:(f,l)=>{if(us.has(String(f.properties.u))){on.push(l)}}}).addTo(DM);
 let dash=null;
 if(extended){const of={type:'FeatureCollection',features:GJ.features.filter(f=>us.has(String(f.properties.u)))};
  dash=L.geoJSON(of,{interactive:false,style:()=>RWMap.overlayStyle(MC.sel), onEachFeature:(f,l)=>{on.push(l);l.bindTooltip(f.properties.n,{permanent:true,direction:'center',className:'ulab'})}}).addTo(DM)}
 on.forEach(l=>{if(!extended){l.bringToFront();l.bindTooltip(l.feature.properties.n,{permanent:true,direction:'center',className:'ulab'})}});
 window.__UT.dlab=on.map(l=>String(l.feature.properties.u));const all=L.geoJSON(GJ);if(on.length)DM.fitBounds(L.featureGroup(on).getBounds(),{padding:[18,18],maxZoom:9});else DM.fitBounds(all.getBounds())}
const fbA=about=>`<p class="fbk"><a class="fbl" href="../feedback.html?about=${about}" data-about="${about}">Something off? Tell us</a></p>`;
const top2=e=>RWGate.scrollBelow(e);
const st=(v,k)=>({v,k,sk:SK,sp:S.sp,pl:S.pl,res:S.res,pts:S.pts,w:S.w,sx:S.sx,unit:S.unit,so:S.so,mc:S.mc,ord:S.ord,yo:S.yo,priv:S.priv,n:S.n,tab:S.tab,mv:S.mv,mu:S.mu,ol:S.ol,wide:wide?1:0,y:v=='list'?scrollY:0});
const oddsAt=(k,r,p,y)=>{const o={res:S.res,pts:S.pts,yo:S.yo};S.res=r;S.pts=p;S.yo=y;try{return odds(k)}finally{Object.assign(S,o)}};
const url=k=>{const u=new URLSearchParams({sp:S.sp=='sheep'&&SK?'sheep-'+SK:S.sp,pl:S.pl,r:S.res,p:S.pts});if(S.w)u.set('w',S.w);if(S.sx)u.set('sx',S.sx);if(wide)u.set('wide',1);if(S.sea)u.set('sea',S.sea);if(S.unit)u.set('unit',S.unit);if(S.so)u.set('so',S.so);if(S.mc)u.set('mc',S.mc);if(S.ord)u.set('ord',S.ord);if(S.yo)u.set('kid',1);if(S.priv)u.set('priv',1);if(k)u.set('h',k);if(S.tab=='map')u.set('tab','map');if(window.RWGate)RWGate.stamp(u);if(window.RWTrophy)RWTrophy.stamp(u);return '?'+u+'#'+(k?'hunt':S.tab=='map'?'map':'list')};
let fromList=false;
function openHunt(k){history.replaceState(st('list'),'',url());history.pushState(st('detail',k),'',url(k));fromList=true;showDetail(k)}
function goBack(){if(fromList)history.back();else{history.replaceState(st('list'),'',url());showList();top2($('out'))}}
const soOf=v=>v=='h'?'h':v=='land'?'land':'';
function apply(s){if(s.sk!==undefined)SK=s.sk||'';Object.assign(S,{sp:s.sp,pl:s.pl,res:s.res,pts:+s.pts,w:s.w||'',sx:s.sx||'',unit:s.unit||'',so:soOf(s.so),mc:s.mc=='h'?'h':'',ord:RWDraw.ordOf(s.ord),yo:+s.yo||0,priv:+s.priv||0,n:+s.n||25,tab:s.tab=='map'?'map':'list',mv:s.mv||null,mu:s.mu??null,ol:s.ol||null});wide=!!s.wide;sync()}
function litSex(){
  if(wide)return S.sx||'';
  if(S.sx==='M'||S.sx==='F')return S.sx;
  const hasM=poolHasExact(S.pl,'M'), hasF=poolHasExact(S.pl,'F');
  if(hasM&&!hasF)return 'M';
  if(hasF&&!hasM)return 'F';
  return null;
}
function markSex(){
  const lit=litSex(), seg=$('sxseg');
  if(!seg)return;
  seg.querySelectorAll('[data-sx]').forEach(b=>b.classList.toggle('on', lit!==null&&b.dataset.sx===lit));
}
function sync(){const av=sxAvail(S.sp);if(window.RWLong&&RWLong.sexParam)S.sx=RWLong.sexParam(S.sx);if(S.sx&&!av.includes(S.sx))S.sx='';const sp2=poolsOf(S.sp);if(!PL[S.pl]||PL[S.pl][0]!=S.sp)S.pl=sp2[0];if(!wide&&S.sx&&!poolHasExact(S.pl,S.sx)){const next=pickSexPool(S.sp,S.sx);if(next)S.pl=next}
 const pick=window.RWLong&&RWLong.sexButtons?RWLong.sexButtons(S.sp,S.sx,av):null;
 if(pick){S.sx=pick.sx;if($('sxbox'))$('sxbox').hidden=!pick.shown;$('sxseg').innerHTML=pick.html;$('sxnote').textContent=pick.note;}
 else{$('sxseg').innerHTML=['',...av.filter(x=>x!=='E')].map(x=>`<button type="button" data-sx="${x}" class="${S.sx==x?'on':''}">${window.RWLong?RWLong.sexLabel(S.sp,x):SXN[x]}</button>`).join('');$('sxnote').textContent='';if($('sxbox'))$('sxbox').hidden=!(av.includes('M')&&av.includes('F'));}
 // Empty sex is not "show every hunt type". Light the sex this hunt type actually returns.
 // Show me all stays lit only when wide is on.
 markSex();
 $('sxseg').querySelectorAll('[data-sx]').forEach(b=>b.onclick=()=>{S.sx=b.dataset.sx;S.vd='';wide=true;sync()});
 const up=uiPools();if(S.sx&&up.length==1){wide=false;S.pl=up[0]}
 $('pools').innerHTML=(wide&&!S.sx?'':S.sx&&up.length>1?`<button data-pl="*" class="${wide?'on':''}">All ${sxOne()} hunts</button>`:'')+up.map(k=>`<button data-pl="${k}" class="${!wide&&k==S.pl?'on':''}">${PSHORT[k]}<br><span class="ptl">${PT[PL[k][1]]}</span></button>`).join('');
 $('pools').querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{if(b.dataset.pl=='*'){wide=true}else{S.pl=b.dataset.pl;wide=false}sync()});
 const t=PL[S.pl][1];$('pnote').textContent=wide?(sxOne()?`Showing every ${sxOne()} hunt. Each hunt type uses its own points. Pick one below to narrow the list.`:'Showing every hunt type for this animal. Pick a hunt type below to narrow the list.'):PL[S.pl][2]+': '+(S.pl=='deer-dh'?'uses your Dedicated Hunter preference points.':S.pl=='sheep-ewe'?'uses your ewe bighorn sheep bonus points.':BIRD.has(S.pl)?`uses your ${SP[S.sp].toLowerCase()} preference points.`:t=='bonus'?'uses your bonus points for this species.':t=='pref'?'uses your preference points for this hunt type.':'random draw, youth only.');
 const nw=NOW.has(S.pl)?5:6;$('plbl').textContent=nw+(wide?'. How many points do you have for this kind of hunt?':t=='bonus'?'. How many bonus points do you have for this species?':'. How many preference points do you have for this hunt type?');if($('ylbl'))$('ylbl').textContent=(t=='lottery'?nw:nw+1)+'. Is the hunter a youth (17 or younger on July 31)?';
 $('ptsbox').hidden=t=='lottery';$('lotnote').hidden=t!='lottery';if($('wbox')){$('wbox').hidden=NOW.has(S.pl);$('wnow').hidden=!NOW.has(S.pl);$('wnow').textContent=S.pl=='turkey-le'?'Every limited-entry turkey permit is any legal weapon: archery, crossbow or shotgun in spring.':S.pl=='bear-le'?'Every limited-entry bear permit is any legal weapon. The hunt type (spring, summer, fall, multi-season, spot-and-stalk) is shown on each hunt.':BIRD.has(S.pl)?`Every ${SP[S.sp].toLowerCase()} permit allows any legal method: ${BW[S.pl].toLowerCase()}.`:''}
 document.querySelectorAll('[data-sp]').forEach(x=>x.classList.toggle('on',x.dataset.sp==(S.sp=='sheep'&&SK?'sheep-'+SK:S.sp)));
 if($('plbox'))$('plbox').hidden=(S.sp=='sheep'&&!!SK)||up.length<=1;
 utRenumber();document.querySelectorAll('[data-res]').forEach(x=>x.classList.toggle('on',x.dataset.res==S.res));
 document.querySelectorAll('[data-yo]').forEach(x=>x.classList.toggle('on',+x.dataset.yo==S.yo));$('pv').textContent=S.pts;$('priv').checked=!!S.priv;
 // Hide a weapon button when no hunt in this list has that weapon for this residency.
 document.querySelectorAll('[data-w]').forEach(x=>{const w=x.dataset.w;x.hidden=!!w&&!Object.keys(UH).some(k=>{const h=UH[k];return inScope(h)&&(!h.cw||S.priv)&&sxOK(k)&&!NOW.has(h.pool)&&h.w.includes(w)&&!!(h.d&&h.d[S.res])})});if(S.w){const cur=document.querySelector('[data-w="'+S.w+'"]');if(cur&&cur.hidden)S.w=''}if($('wbox')&&[...document.querySelectorAll('[data-w]')].every(x=>!x.dataset.w||x.hidden))$('wbox').hidden=true;
 document.querySelectorAll('[data-w]').forEach(x=>x.classList.toggle('on',x.dataset.w==S.w));if($('ynote'))$('ynote').hidden=!S.yo;
 if(unitCtl){unitCtl.refresh();const el=$('unitq');if(el&&el.value!==S.unit)unitCtl.set(S.unit)}}
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a.fbl');if(a)a.href='../feedback.html?about='+a.dataset.about+'&from='+encodeURIComponent(location.href)},true);
addEventListener('popstate',e=>{if(window.RWTrophy)RWTrophy.read();const s=e.state;if(!s){$('out').hidden=true;$('detail').hidden=true;return}apply(s);
 if(s.v=='detail'){fromList=false;showDetail(s.k)}else{PY=s.tab=='map'?s.y||0:null;showList();requestAnimationFrame(()=>scrollTo(0,s.y||0))}});
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{const v=b.dataset.sp;SK=v=='sheep-d'?'d':v=='sheep-rm'?'rm':'';S.sp=SPUI(v);wide=false;S.sx='';sync();const l=litSex();if(l&&$('sxbox')&&!$('sxbox').hidden&&uiPools().length>1){S.sx=l;wide=true;sync()}});
function plboxHidden(){return !!($('plbox')&&$('plbox').hidden)}
function utRenumber(){const hide=plboxHidden();document.querySelectorAll('.dox .lbl').forEach(l=>{if(!l.dataset.n0||(l.dataset.n1!==undefined&&l.textContent!==l.dataset.n1))l.dataset.n0=l.textContent;const m=l.dataset.n0.match(/^(\d+)\.\s*(.*)$/);if(!m)return;let n=+m[1];if(hide&&n>3)n--;l.textContent=n+'. '+m[2];l.dataset.n1=l.textContent})}
document.querySelectorAll('[data-res]').forEach(b=>b.onclick=()=>{S.res=b.dataset.res;sync()});
document.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{S.w=b.dataset.w;sync()});
document.querySelectorAll('[data-yo]').forEach(b=>b.onclick=()=>{S.yo=+b.dataset.yo;sync()});
$('priv').onchange=()=>{S.priv=$('priv').checked?1:0};
const step=x=>{S.pts=Math.max(0,Math.min(MAXP,S.pts+x));$('pv').textContent=S.pts};$('pm').onclick=()=>step(-1);$('pp').onclick=()=>step(1);
$('go').onclick=()=>{S.n=25;S.on=0;S.mv=null;S.mu=null;S.ol=null;history.pushState(st('list'),'',url());showList();top2(document.getElementById('nomatch')||$('out'))};
unitCtl=RWUnit.bind({input:$('unitq'),clear:$('unitclr'),list:$('unitlist'),submit:()=>$('go').click(),onChange:v=>{S.unit=v},getUnits(){const s=[];const seen=new Set();for(const k in UH){if(UH[k].sp!=S.sp||!sheepOK(UH[k]))continue;for(const u of utUnits(k)){const x=String(u);if(!x||seen.has(x))continue;seen.add(x);s.push(x)}}return s}});
if(Q.get('sp')&&typeof UH!='undefined'){const qs=Q.get('sp');SK=qs=='sheep-d'?'d':qs=='sheep-rm'?'rm':qs=='sheep'?(sheepKindOf(Q.get('pl')||'')||'d'):'';const sp0=SPUI(qs);const sp=SP[sp0]?sp0:'elk',pl=PL[Q.get('pl')]&&PL[Q.get('pl')][0]==sp?Q.get('pl'):poolsOf(sp)[0];
 apply({sp,pl,res:Q.get('r')=='nonres'?'nonres':'res',pts:Math.max(0,Math.min(MAXP,+Q.get('p')||0)),w:'AMR'.includes(Q.get('w')||'-')?Q.get('w'):'',sx:(window.RWLong&&RWLong.sexParam?RWLong.sexParam(Q.get('sx')||''):((Q.get('sx')==='E')?'':Q.get('sx')||'')),unit:Q.get('unit')||'',so:soOf(Q.get('so')),mc:Q.get('mc')=='h'?'h':'',ord:RWDraw.ordOf(Q.get('ord')),yo:Q.get('kid')?1:0,priv:Q.get('priv')?1:0,wide:Q.get('wide')?1:0,n:25,tab:Q.get('tab')=='map'||location.hash=='#map'?'map':'list'});if(Q.get('sea'))S.sea=Q.get('sea');
 const h=Q.get('h');history.replaceState(st('list'),'',url());if(h&&UH[h]&&UH[h].pool==S.pl&&(paid()||isSample(h))){history.pushState(st('detail',h),'',url(h));fromList=true;showDetail(h)}else showList()}
sync();
window.__UT={otcRows,OU:()=>OU,FP,oddsAt,hWhat,hsv,lsort,hbk,hBest,ranked,odds,SX,sxAvail,S,MC,vcol,fee,NOW};
window.RWFindRefresh=function(){const det=$('detail'),out=$('out');if(det&&!det.hidden)return;if(out&&!out.hidden)showList()};
window.__DRAW={max:MAXP,pointsMatter,contexts(){const out=[];for(const pl of Object.keys(PL))for(const res of ['res','nonres'])out.push({id:pl+' '+res,apply(){Object.assign(S,{sp:PL[pl][0],pl,res,w:'',sx:'',unit:'',so:'',ord:'',yo:0,priv:0})}});return out},setPts(p){S.pts=p},list(){return ranked()},ordered(dir){const prev=S.ord;S.ord=dir;try{return rowsInOrder(ranked())}finally{S.ord=prev}},measure:rowMeasure,tie};
})();
