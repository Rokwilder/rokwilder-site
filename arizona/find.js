// Find Your Hunt: Arizona. Same look and verdict cutoffs as the Colorado and Utah tools.
// Odds come from AZGFD's own Bonus Point Reports (2026 elk and pronghorn, 2026 fall, 2027 spring), built by scripts/build-arizona-odds.mjs (method in that file and in
// AZ_META.method): permits issued to that residency at that point level divided by that residency's 1st + 2nd choice
// applicants at that point level, capped at 100%, smoothed so odds never drop as points go up. Residents and nonresidents
// are figured separately.
// Free shows the verdict word and the harvest-success band. Exact numbers (draw %, odds by points, points needed, draw tables,
// tags, applicants, harvest %, hunter counts) are Research Pass only and are not in the public data file (band values only).
(function(){
const FP=window.RW_FP===true;   // true only when a Research Pass data file is loaded (member loader; not on the site yet)
const FPN='<span class="fpn">Exact odds and harvest %: Research Pass</span>';
// What the Research Pass adds: shown on the free results only (hidden when Research Pass data is loaded). Every line is something the
// Research Pass view of this page really shows (see the FP branches); prices match pricing.html.
const fpBox=()=>(FP||window.RW_FP===true)?'':`<aside class="fpbox rw-fp-cta" aria-label="What the Research Pass adds"><p class="fpt">What the Research Pass adds on top of this list</p><ul><li>Exact draw odds at every point level, in 9 states across the West and Plains, where we have published them</li><li>Find Your Hunt, the Hunt Planner, and the AI Hunt Advisor</li><li>Past draws, and a multi-year look where we have the years</li><li>Exact harvest success % and how many hunters it's based on</li></ul><p class="fpp">This list is the free look: verdicts and harvest bands. Exact percentages are not in the public file. The UnitIQ Research Pass is research before the draw: exact draw odds, Find Your Hunt, the Hunt Planner, and the AI Hunt Advisor in 9 states across the West and Plains. No hotspot maps, glassing spots, or waypoints. Research Pass: $29.99 a year. Founding Hunter: $19.99 a year for the first 200 members, locked as long as you keep renewing.<span class="rw-offer" data-pricing="../pricing.html" data-kind="aside"></span></p><p class="renew">Founding Hunter price: renews every year at $19.99, locked as long as you keep renewing. Regular price: renews every year at $29.99. You can cancel anytime from your account.</p></aside>`;
const fpLine=()=>(FP||window.RW_FP===true)?'':`<p class="fpl rw-fp-cta">Exact odds and harvest numbers for every hunt come with the Research Pass<span class="rw-offer" data-pricing="../pricing.html" data-kind="paren"></span></p>`;
const paid=()=>window.RWGate?RWGate.paid():FP;
const isSample=k=>{const u=AH[k]&&AH[k].u||[];return u.includes('7')||u.includes('1')};
const $=id=>document.getElementById(id);const Q=new URLSearchParams(location.search);
const MAXP=AZ_META.maxp;const SRC=AZ_META.src;
let S={sp:'elk',pl:'elk-bull',res:'res',pts:0,w:'',sx:'',unit:'',so:'',mc:'',ord:'',yo:0,champ:0,n:25,tab:'list',mu:null};
let wide=false;
// Bighorn sheep is split into Desert bighorn and Rocky Mountain bighorn, using AZGFD's own hunt types (pools sheep-d and sheep-rm).
let SK='';
const SPUI=sp=>sp=='sheep-d'||sp=='sheep-rm'?'sheep':sp;
const sheepOK=h=>!SK||h.pool=='sheep-'+SK;
const spName=()=>SK?(SK=='d'?'Desert bighorn':'Rocky Mountain bighorn'):SP[S.sp];
// Arizona elk: step 2 (Bulls / Cows / Show me all) is the only bull or cow question. The old hunt-type row is hidden for elk,
// and elk is searched across all hunt types, so any-elk tags show under both Bulls and Cows.
const elkAll=()=>S.sp=='elk'||S.sp=='deer';
// Elk and deer ask bull/cow (buck/doe) once in step 2, then list every hunt of that sex across all hunt types.
let elkAnyOnly=false;
let unitCtl=null;
function azUnits(k){const h=AH[k];return [].concat(h.u||[], h.area||[])}
const SP={elk:'Elk',pronghorn:'Pronghorn',deer:'Deer',turkey:'Turkey',javelina:'Javelina',sheep:'Bighorn sheep',bison:'Bison',crane:'Sandhill crane',bear:'Black bear'};
const PL=AZ_META.pools;const poolsOf=sp=>Object.keys(PL).filter(k=>PL[k][0]==sp&&(sp!='sheep'||!SK||k=='sheep-'+SK));
const PSHORT={'elk-bull':'Bull','elk-cow':'Antlerless','elk-any':'Any elk','ph':'Buck pronghorn','deer-ad':'Any antlered deer','deer-mule':'Antlered mule deer','deer-wt':'Antlered whitetail','deer-al':'Antlerless or any deer','turkey-s':'Spring','turkey-f':'Fall','jav-s':'Spring','jav-f':'Fall','sheep-d':'Desert bighorn','sheep-rm':'Rocky Mountain bighorn','bison':'Bison','crane':'Sandhill crane'};
const WN={'':'Any weapon',R:'General (any legal weapon)',A:'Archery only',M:'Muzzleloader',H:'HAM (handgun, archery, muzzleloader)',S:'Shotgun shooting shot'};
const AZ_EST="Estimate: based on how many hunters at your point level drew this tag in Arizona's most recent draw for it.";
const DY={M:'2026',F:'2026',S:'2027'};const DRN={M:'2026 elk and pronghorn draw',F:'2026 fall draw',S:'2027 spring draw'};
const DRAW={M:'elk and pronghorn draw',F:'fall draw',S:'spring draw'};
const VERD=v=>v>=.995?"YES, you'll draw":v>=.75?'LIKELY':v>=.25?'MAYBE':v>0?'LONG SHOT':'NOT THIS YEAR';
const pct=v=>{const r=Math.round(v*100);return v>0&&r==0?'under 1%':v<1&&r==100?'over 99%':r+'%'};
const AHk=Object.keys(AH);
// Sex of each hunt, from the "legal wildlife" in AZGFD's hunt tables, read with the Commission's definitions (R12-4-101):
// bull elk, buck pronghorn, antlered deer, ram, bearded turkey, adult/designated bull bison = male; antlerless elk or deer,
// designated cow bison, cow bison only = female; "any" elk, deer, turkey, javelina or sandhill crane, and designated yearling
// bison ("any bison less than three years of age") = either sex.
const SXN={'':'Any',M:'Male',F:'Female',E:'Either sex'};
function sxOf(h){const l=h.legal||'';if(/^(Bull elk|Buck pronghorn|Any antlered deer|Antlered (mule|whitetail) deer|Any ram|Bearded turkey|Designated bull bison|Bull bison only)$/.test(l))return'M';
 if(/^(Antlerless (elk|deer)|Designated cow bison|Cow bison only)$/.test(l))return'F';if(/^(Any (elk|deer|turkey|javelina|sandhill crane)|Designated yearling bison)$/.test(l))return'E';return null}
const SX={};for(const k of AHk)SX[k]=sxOf(AH[k]);
function sexOk(sx){if(!S.sx)return true;if(sx==S.sx)return true;return (sx=='E'||sx==''||sx==null)&&S.sx!='E'}
const sxOK=k=>sexOk(SX[k]);
const SXW={elk:{M:'bull',F:'antlerless (cow)',E:'any elk'},deer:{M:'antlered (buck)',F:'antlerless (doe)',E:'any deer'},pronghorn:{M:'buck'},turkey:{M:'bearded turkey (spring)',E:'any turkey (fall)'},javelina:{E:'any javelina'},sheep:{M:'ram'},bison:{M:'bull',F:'cow',E:'yearling (under 3 years old, bull or cow)'},crane:{E:'any sandhill crane'}};
const sxAvail=sp=>{const o=new Set();for(const k of AHk)if(AH[k].sp==sp&&sheepOK(AH[k])&&SX[k])o.add(SX[k]);return['M','F','E'].filter(x=>o.has(x))};
function sxNote(sp,av){const w=SXW[sp]||{};const lead=window.RWLong?RWLong.sexNote(sp,av):'';return (lead?lead+' ':'')+av.map(x=>`${SXN[x]} means ${w[x]||(x=='E'?'either sex':SXN[x].toLowerCase())}`).join('. ')+". From the legal animal in AZGFD's hunt tables. Only the choices this species has are shown."}
const sxPools=sp=>poolsOf(sp).filter(pl=>!S.sx||AHk.some(k=>AH[k].pool==pl&&sexOk(SX[k])));
// Show me all lists every hunt type. Bulls and Cows stay on a hunt type that actually has that sex.
function poolHasExact(pl, sx){return AHk.some(k=>AH[k].pool===pl&&SX[k]===sx&&(AH[k].t!=='youth'||S.yo)&&(AH[k].t!=='champ'||S.champ))}
function pickSexPool(sp, sx){const all=poolsOf(sp);const exact=all.filter(pl=>poolHasExact(pl, sx));if(exact.includes(S.pl))return S.pl;return exact[0]||S.pl}
const avail=h=>(h.t!='youth'||S.yo)&&(h.t!='champ'||S.champ);
const wOK=h=>!S.w||h.w==S.w;
function azDateLine(h){return h&&h.d?(h.dr=='S'?'2027 dates: ':'2026 dates: ')+h.d:'Dates: see AZGFD regulations'}
function azSeaBar(){const items=[['','All'],['A','Archery'],['M','Muzzleloader'],['R','General']];
 return `<div class="vbar" role="group" aria-label="Season">${items.map(([k,w])=>`<button type="button" class="vb${S.w===k?' on':''}" data-azsea="${k}">${w}</button>`).join('')}</div><p class="dq">Season dates are printed on each hunt, from the AZGFD hunt tables.</p>`}
function odds(k){const h=AH[k];if(!h.od)return null;const b=h.od[S.res];if(!b)return null;return b.o[Math.min(S.pts,MAXP)]}
function tie(a,b){const d=RWUnit.sortNum(azUnits(a.k))-RWUnit.sortNum(azUnits(b.k));if(d)return d;const da=String(AH[a.k].d||''),db=String(AH[b.k].d||'');if(da!==db)return da<db?-1:1;return String(AH[a.k].n).localeCompare(String(AH[b.k].n),undefined,{numeric:true})}
function ranked(){const rows=AHk.filter(k=>{const h=AH[k];if(!plOK(h)||!avail(h)||!wOK(h)||!sxOK(k)||!RWUnit.hit(azUnits(k),S.unit))return false;const v=odds(k);return v!=null&&v>0})
 .map(k=>({k,v:odds(k)}));return RWDraw.byDraw(rows,row=>RWDraw.spanBand(row.k,S.res,S.pts),row=>row.v,tie)}
function oddsAtPts(k,pts){const p=S.pts;S.pts=pts;try{return odds(k)}finally{S.pts=p}}
function rowMeasure(x){return RWDraw.measure(p=>oddsAtPts(x.k,p),S.pts)}
function rowsInOrder(r){if(S.ord!=='hard'&&S.ord!=='easy')return lsort(r);return RWDraw.order(r,S.ord,rowMeasure,tie)}
const pointsMatter=()=>true;
const orderLine=fallback=>S.ord==='hard'?'Hardest to draw first.':S.ord==='easy'?'Easiest to draw first.':fallback;
const noHist=()=>AHk.filter(k=>{const h=AH[k];return plOK(h)&&avail(h)&&wOK(h)&&sxOK(k)&&!h.od});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const tag=h=>(h.t=='youth'?'<b class="yb">YOUTH ONLY</b> ':'')+(h.t=='champ'?'<b class="yb">CHAMP</b> ':'')+(h.t=='lo'?'<b class="sx">Limited opportunity</b> · ':'');
function title(k){const h=AH[k];return `${tag(h)}${esc(h.legal)} · ${esc(h.area)} · ${WN[h.w]}`}
function succHTML(k,cls){const h=AH[k],x=h.hv;if(!x||x[3]==null)return `<div class="${cls}">${hsLab(k)}<b>No data</b> <span>for hunter success (no matching hunt in AZGFD's latest harvest summary)</span></div>`;
 if(!FP)return `<div class="${cls}">${hsLab(k)}${hdot(x[3])}<b>${HBW[hbk(x[3])]}</b> <span>${HBR[hbk(x[3])]} of hunters harvested ${hWhat(k)}</span>${hSrc(`AZGFD ${x[0]} harvest summary`,null)}${ssn(x[1])}</div>`;
 return `<div class="${cls}">${hsLab(k)}<b>${x[3]}%</b> <span>of hunters harvested ${hWhat(k)}</span>${hSrc(`AZGFD ${x[0]} harvest summary`,x[1])}${ssn(x[1])}</div>`}
// What the harvest number counts: AZGFD's elk and deer summaries split harvest into bull/spike/cow/calf and buck/antlerless
// (mule deer and whitetail); on every bull, buck and whitetail-buck hunt here the other columns are 0, and the reverse for
// antlerless hunts. Pronghorn and bighorn draw hunts are buck-only and ram-only. Other species use the species name.
const SPN={elk:'an elk',deer:'a deer',pronghorn:'a pronghorn',turkey:'a turkey',javelina:'a javelina',sheep:'a bighorn sheep',bison:'a bison',crane:'a sandhill crane',bear:'a black bear'};
const HN={elk:{M:'a bull elk',F:'a cow or calf elk'},deer:{M:'a buck deer',F:'an antlerless deer'},pronghorn:{M:'a buck pronghorn'},sheep:{M:'a bighorn ram'}};
function hWhat(k){const h=AH[k];if(h.legal=='Antlered whitetail deer')return 'a whitetail buck';return (HN[h.sp]||{})[SX[k]]||SPN[h.sp]||'one'}
// Arizona has no mule-deer-only muzzleloader hunts: every muzzleloader deer hunt is "Any antlered deer" (mule deer or whitetail)
// or "Antlered whitetail deer". So "Antlered mule deer" + Muzzleloader lists the "Any antlered deer" muzzleloader hunts, with a note.
const XP={'deer-mule':{M:'deer-ad'}};
const plOK=h=>{if(!sheepOK(h))return false;if(elkAll()){if(S.sp=='elk'&&elkAnyOnly&&!wide&&!S.sx)return h.pool=='elk-any';if(h.sp)return h.sp==S.sp;const m=PL[h.pool];return !!(m&&m[0]==S.sp)}if(wide){if(h.sp)return h.sp===S.sp;const meta=PL[h.pool];return !!(meta&&meta[0]===S.sp)}return h.pool==S.pl||(!!S.w&&(XP[S.pl]||{})[S.w]==h.pool)};
const xpNote=()=>!elkAll()&&S.pl=='deer-mule'&&S.w=='M'?'<p class="dq"><b>Muzzleloader mule deer:</b> AZGFD has no muzzleloader hunts for mule deer only. These muzzleloader hunts are for any antlered deer, so a mule deer buck (or a whitetail buck) is legal.</p>':''
const ptsWord=()=>`${S.pts} point${S.pts==1?'':'s'}`;
const nextDraw=h=>h.dr=='M'?'2027 elk and pronghorn draw':h.dr=='F'?'2027 fall draw':'next spring draw';
function bandSeason(k){const h=k&&AH[k];if(!h||!window.RWSeason)return {y:null,kind:'estimate'};const named=RWSeason.maxYear(nextDraw(h));if(named)return {y:named,kind:'estimate'};const onHunt=RWSeason.maxYear(h.d);return {y:onHunt==null?null:onHunt+1,kind:'estimate'}}
function verdictLine(v,k){if(v==null)return 'NO DATA';const s=bandSeason(k);return window.RWSeason?RWSeason.label(s.y,s.kind,VERD(v)):VERD(v)}
function oddsHTML(v,cls,k){const h=AH[k];if(!FP)return `<div class="${cls} lk">${FPN}</div>`;return `<div class="${cls}"><b>${pct(v)}</b> <span>draw odds with ${ptsWord()}</span></div>`}
const fee=h=>h.fee;const money=n=>'$'+n.toLocaleString();
const vcolList=[[.995,'#263E2C'],[.75,'#6F7F4F'],[.25,'#C4B28C'],[.05,'#D2501F']];
const MC={yes:'#263E2C',likely:'#6F7F4F',maybe:'#C4B28C',long:'#D2501F',none:'#E8E0D2',bg:'#2A2D26',sel:'#C8792F',otc:'#6A4C93'};
// Over the counter: its own purple, outside both the draw-odds ramp and the harvest blues.
const otcKey=()=>hasOTC()?[{b:'otc',w:'Over the counter',d:'no hunt to draw here with your choices, but an over-the-counter nonpermit-tag is sold (no draw)',st:fillSt(MC.otc,1)}]:[];
const vcol=v=>v>0&&v<.05?MC.long:(vcolList.find(c=>v>=c[0])||[0,MC.none])[1];const vdot=v=>`<i class="vdot" style="background:${vcol(v)}"></i>`;
const bk=(d,pg)=>{const t={M:'2026 Pronghorn and Elk Regulations',F:'2026–27 Arizona Hunting Regulations',S:'2027 Spring Hunting Regulations'}[d];return `<a href="${SRC.bk[d]}">${t}</a>${pg?' ('+(typeof pg=='number'?'PDF page '+pg:pg)+')':''}`};
const rep=d=>{const s=SRC[{M:'M26',F:'F26',S:'S27'}[d]];const n={M:'2026 elk and pronghorn',F:'2026 fall',S:'2027 spring'}[d];return `AZGFD ${n} draw reports: <a href="${s.bp}">Bonus Point Report</a>, <a href="${s.bonus}">Bonus Pass</a>, <a href="${s.p12}">1-2 Pass</a>`};
const gmu=u=>`https://www.azgfd.com/location/gmu-${u.toLowerCase()}/`;
const RG=AZ_META.regions;const RGN={I:'Region I (Pinetop)',II:'Region II (Flagstaff)',III:'Region III (Kingman)',IV:'Region IV (Yuma)',V:'Region V (Tucson)',VI:'Region VI (Mesa)'};
const RGU=r=>`https://www.azgfd.com/location-type/region-${r.toLowerCase()}-gmus/`;
// Youth box: what a youth can get for this species
function youthBox(){const sp=S.sp;if(sp=='bear')return '';
 const yo=AHk.filter(k=>AH[k].sp==sp&&AH[k].t=='youth');
 if(!S.yo)return yo.length?`<p class="note ybox"><b>Hunting with a youth (under 18)?</b> Arizona has ${yo.length} youth-only ${SP[sp].toLowerCase()} hunts. Turn on "Yes, youth" in step ${window.RWStepNo?RWStepNo('#ylbl',plboxHidden()?6:7):(plboxHidden()?6:7)} to see them.</p>`:'';
 const li=[];const fy={elk:'$63 resident, $65 nonresident',deer:'$38 resident, $40 nonresident',javelina:'$28 resident, $30 nonresident',turkey:'$23 resident, $25 nonresident'}[sp];
 if(yo.length)li.push(`<b>Youth-only hunts:</b> ${yo.length} ${SP[sp].toLowerCase()} hunt${yo.length==1?'':'s'} in the current booklets${yo.some(k=>plOK(AH[k]))?', listed below with the rest':'. None are in the hunt type you picked; try another type in step '+(window.RWStepNo?RWStepNo(plboxHidden()?'#sxbox .lbl':'#plbox .lbl',plboxHidden()?2:3):(plboxHidden()?2:3))+''}. Youth hunters can take part up to their 18th birthday. A youth who turns 18 after opening day can finish that youth-only hunt.`);
 else li.push(`${SP[sp]} has no youth-only draw hunts in the current booklets. Youth draw with everyone else, using the same points.`);
 if(fy)li.push(`<b>Youth-only fee:</b> ${fy} (includes the application fee). A youth pays the regular fee if the application also lists a regular hunt.`);
 if(sp=='turkey')li.push('<b>No draw needed:</b> a youth-only fall turkey nonpermit-tag is sold over the counter ($10) for the youth-only nonpermit fall hunt in Units 4A, 4B, 6A and 27.');
 li.push('<b>Age rules:</b> no one under 10 may hunt big game in Arizona. Ages 10 through 13 must finish a hunter education course first. A youth combination hunt and fish license (ages 10–17) is $5.');
 return `<div class="note ybox"><p><b>Youth (under 18): what's available</b></p><ul>${li.map(x=>`<li>${x}</li>`).join('')}</ul><p class="note">Source: ${bk('F','PDF pages 7 and 24')}.</p></div>`}
function spNote(){const sp=S.sp;
 if(sp=='elk'||sp=='pronghorn')return `<p class="note"><b>Next draw:</b> the 2027 elk and pronghorn draw. Apply by Feb. 2, 2027, 11:59 p.m. Arizona time. Online applications open in early to mid-January. Odds on this page still use the 2026 hunts and permit numbers.${sp=='elk'?' <b>No draw needed:</b> elk nonpermit-tags are sold over the counter for some areas ($135 resident, $650 nonresident). They\'re listed after the draw hunts.':''} Source: <a href="https://azgfd-live-portal-wordpress-pantheon.s3.us-west-2.amazonaws.com/wp-content/uploads/2026/12/23081340/2027-Pronghorn-and-Elk-Regulations_web.pdf">2027 Pronghorn and Elk Regulations</a>.</p>`;
 if(sp=='deer'||sp=='sheep'||sp=='bison'||sp=='crane'||S.pl=='turkey-f'||S.pl=='jav-f')return `<p class="note"><b>Next draw:</b> the 2027 fall draw (deer, fall turkey, fall javelina, bighorn sheep, fall bison, sandhill crane). AZGFD usually posts the booklet in early May with a deadline in June (2026 was June 2, 2026, 11:59 p.m. Arizona time). Your odds use the 2026–27 hunts and permit numbers until the new booklet is out.${sp=='deer'?' <b>No draw needed:</b> archery-only deer nonpermit-tags are sold over the counter ($45 resident, $300 nonresident; nonresident tags are capped). They\'re listed after the draw hunts.':''}${S.pl=='turkey-f'?' <b>No draw needed:</b> archery turkey nonpermit-tags ($25 resident, $90 nonresident) are sold over the counter for the archery-only nonpermit seasons.':''}${S.pl=='jav-f'?' <b>No draw needed:</b> javelina nonpermit-tags ($25 resident, $100 nonresident) are sold over the counter for the archery-only nonpermit seasons.':''} Source: ${bk('F','PDF pages 6–7')}.</p>`;
 if(S.pl=='turkey-s'||S.pl=='jav-s')return `<p class="note"><b>Next draw:</b> the 2027 spring draw closed Oct. 6, 2026, and results are out, so the next chance is the spring draw in fall 2027 (for 2028 hunts). AZGFD usually posts that booklet in early September with a deadline in October. Hunts and permits shown are from the 2027 spring booklet. Odds use AZGFD's 2027 spring draw results, the newest posted. From the 2026 to the 2027 spring draw, 1st-choice applicants per hunt ${AZ_META.grow.S<0?'fell':'rose'} about ${Math.abs(Math.round(AZ_META.grow.S*100))}% (the middle hunt).${S.pl=='turkey-s'?' <b>No draw needed:</b> archery turkey nonpermit-tags ($25 resident, $90 nonresident).':' <b>No draw needed:</b> javelina nonpermit-tags for the archery-only nonpermit seasons ($25 resident, $100 nonresident).'} Source: ${bk('S','PDF pages 4–5')}.</p>`;
 return ''}
function bearNote(){return `<div class="note"><p><b>Arizona black bear has no draw.</b> Every bear hunt in the 2026–27 fall booklet and the 2027 spring booklet is a nonpermit-tag hunt: you buy a bear tag over the counter ($25 resident, $150 nonresident) and hunt the open units until the season ends or the unit's female harvest limit is reached. You must check that the unit is still open before you hunt. Source: ${bk('F','PDF pages 7 and 46')}, ${bk('S','PDF page 21')}.</p></div>`}
// ===== Over-the-counter (nonpermit-tag) hunts: arizona/otc.js, from AZGFD's nonpermit-tag tables =====
// No draw and no bonus points, so no verdicts. One row per unit; named elk hunt areas are rows under "Special hunt areas".
const OTCL=()=>typeof AZ_OTC!='undefined'?AZ_OTC:[];
const hasOTC=()=>OTCL().some(r=>r.pl==S.pl||plOK({pool:r.pl}));
function otcOK(r){if(!(r.pl==S.pl||plOK({pool:r.pl})))return false;if(r.yo&&!S.yo)return false;if(S.w&&r.w!=S.w)return false;if(!sexOk(r.sx||''))return false;return true}
function otcRows(){const o=[];OTCL().filter(otcOK).forEach(r=>r.u.forEach(u=>o.push({u,r})));const hv=x=>x.r.hb[x.u]??-1,un=u=>u=='SP'?999:parseInt(u);
 return o.sort((a,b)=>(S.so=='h'?hv(b)-hv(a):0)||un(a.u)-un(b.u)||a.u.localeCompare(b.u)||OTCL().indexOf(a.r)-OTCL().indexOf(b.r))}
const ADT=s=>s.replace(/\b(Jan|Feb|Mar|Apr|Aug|Sep|Oct|Nov|Dec)\b/g,m=>({Jan:'Jan.',Feb:'Feb.',Mar:'March',Apr:'April',Aug:'Aug.',Sep:'Sept.',Oct:'Oct.',Nov:'Nov.',Dec:'Dec.'})[m]).replace(/ - /g,'–');
const OWHO={deer:'a deer'};
function otcHarv(x){const r=x.r,b=r.hb[x.u],n=r.hn[x.u];if(r.sp!='deer')return `<div class="fs"><span class="hsl">Harvest success</span><b>No data</b> <span>AZGFD doesn't publish a harvest number for this nonpermit-tag hunt</span></div>`;
 return `<div class="fs"><span class="hsl">Harvest success · 2025</span>${b==null?'<b>No data</b> <span>no 2025 number for this unit</span>':`${hdot(b)}<b>${HBW[hbk(b)]}</b> <span>${HBR[hbk(b)]} of hunters harvested a deer (all OTC archery deer in this unit)</span>`}${hSrc('AZGFD 2025 over-the-counter archery deer questionnaire',null)}${b!=null?ssn(n):''}</div>`}
const otcDot=()=>`<i class="vdot" style="background:${MC.otc}"></i>`;
const oWho=r=>`Residents and nonresidents: $${r.fee[0]} resident, $${r.fee[1]} nonresident, plus a valid Arizona hunting or combination license.`;
const oWhy=r=>r.sp=='deer'?' Each unit closes when its harvest limit is reached; check that it is still open at azgfd.gov/harvestreports. Tags are good for one calendar year, so January hunting needs a 2027 tag. Nonresident tags are sold at otcarchery.azgfd.com and are limited.':r.sp=='elk'?' Elk numbers in these areas are very low and success is expected to be very low (AZGFD). One elk per calendar year; get landowner permission on private land.':r.yo?' Youth only (under 18).':'';
function otcLi(x,i){const r=x.r,tu=x.u=='SP'?r.area:`Unit ${x.u}`;
 return `<li><div class="oh" data-k="${r.t}" data-u="${x.u}"><span class="rk">${i+1}</span><span class="ft">${esc(tu)} · ${WN[r.w]} · ${esc(r.legal)}</span><span class="ov">${otcDot()}OVER THE COUNTER</span>`+
 `<span class="fd">Over the counter, no draw needed. ${r.sp=='deer'?'Booklet sale schedule: residents buy the tag at an AZGFD office (from Nov. 2, 2026) or a license dealer (from Nov. 23, 2026); nonresidents buy online only, from Nov. 2, 2026, 8 a.m. Arizona time':'Buy the tag at an AZGFD office or a license dealer'}. Season ${ADT(r.d)}.</span>`+
 `<span class="fd">${oWho(r)} No bonus points needed or used.${r.nt?` In unit ${x.u}: ${esc(r.nt)}.`:''}${x.u!='SP'&&r.u.length>1?` Open areas as printed: ${esc(r.area)}.`:''}${oWhy(r)}</span>${otcHarv(x)}<span class="fk">${r.t} · ${bk(r.bk,r.pg)}</span></div></li>`}
function otcSec(o){if(!hasOTC())return'';const ns=S.on||25;
 return `<h3 id="otc" class="oth">Over the counter: no draw needed (${o.length})</h3><p class="dq">${o.length?`Nonpermit-tags aren't drawn and don't use bonus points, so there are no odds. One row per unit, ${S.so=='h'?'best harvest success first, then by unit':'by unit'}.`:'No over-the-counter nonpermit-tag matches these choices.'} From AZGFD's nonpermit-tag tables.</p>`+
  (o.length?`<ol class="fl otl">`+o.slice(0,ns).map(otcLi).join('')+'</ol>':'')+(o.length>ns?`<button class="btn o big2" id="omore">Show ${Math.min(25,o.length-ns)} more over-the-counter (${o.length-ns} left)</button>`:'')}
function otcTop(o){if(!hasOTC())return'';return `<p class="note otn"><b>No draw needed:</b> ${o.length?`${o.length} over-the-counter (nonpermit-tag) hunt${o.length==1?'':'s'} match${o.length==1?'es':''} your choices. <a href="#otc" class="otj">See them after the draw list</a>.`:'no over-the-counter nonpermit-tag matches these choices (some are archery, HAM or youth only).'}</p>`}
function azPkg(k){if(!paid()||!window.RWLand)return '';const h=AH[k],units=(h.u||[]).map(String).filter(u=>u&&u!=='SP');if(units.length!==1)return '';
 return RWLand.extra({place:'Unit '+units[0],href:RWLand.pkgHref('../','az',units[0],h.sp)})}
function azKeys(){return AHk.filter(k=>{const h=AH[k];return plOK(h)&&avail(h)&&wOK(h)&&sxOK(k)&&RWUnit.hit(azUnits(k),S.unit)})}
function azName(k){const h=AH[k];return h.area||h.legal||String(h.n)}
function azOpts(member){return {points:S.pts,rule:window.RWLong?RWLong.rules.az:'',member:!!member,next:window.RWLong?RWLong.nextFromHistory(azKeys(),S.res,S.pts,azName):null}}
function azSpec(){return {pointsOn:true,closest:window.RWLong?RWLong.closestPoints(azKeys(),(k,p)=>oddsAtPts(k,p)>0,MAXP):null,points:S.pts,seasonOn:!!S.w,altSex:window.RWLong?RWLong.altSex(S.sp,S.sx,sxAvail(S.sp)):''}}
function lsHead(rows,member,choiceN){if(window.RWLong)return RWLong.head(rows,RWLong.withZero(azOpts(member),choiceN,azSpec()));const n=rows.length;return n?`<h2 id="lt">${n} hunt${n==1?'':'s'} you can draw</h2>`:''}
function lsOrder(rows){if(!(window.RWLong&&RWLong.allLong(rows)))return rows;if(S.ord==='hard'||S.ord==='easy'||S.so==='h')return rows;return RWLong.bestFirst(rows)}
function showList(){const o=$('out');$('detail').hidden=true;o.hidden=false;
 if(S.sp=='bear'){o.innerHTML=`<h2 id="lt">Black bear</h2>${bearNote()}${fbA('find')}`;return}
 const r=lsOrder(ranked()),nh=noHist(),oR=otcRows();
 const typeLabel=elkAll()?(wide?'all hunt types':S.sp=='deer'?(S.sx=='F'?'Doe tags, plus any-deer tags':'Buck tags, plus any-deer tags'):elkAnyOnly&&!S.sx?'Any elk':S.sx=='F'?'Cow tags, plus any-elk tags':'Bull tags, plus any-elk tags'):wide?'all hunt types':PSHORT[S.pl];
 // Cows, Does, and Bulls set the sex and a hunt type whose name already says it.
 // Skip the extra male or female word in that case. Show me all, and a type that
 // does not name cow, doe, bull, buck, ram, ewe, or antlerless, still keep it.
 const sexBit=S.sx&&!/\b(cow|doe|bull|buck|ram|ewe|antlerless)\b/i.test(typeLabel||'')?' · '+SXN[S.sx].toLowerCase():'';
 const who=`${spName()}${typeLabel&&typeLabel!=spName()?' · '+typeLabel:''} · ${S.res=='res'?'Arizona resident':'Out of state'} · ${ptsWord()} · ${WN[S.w].toLowerCase()}${sexBit}${S.yo?' · youth':''}`;
 const tabs=`<div class="tabs" role="tablist"><button role="tab" class="tb${S.tab=='list'?' on':''}" aria-selected="${S.tab=='list'}" data-tab="list">List</button><button role="tab" class="tb${S.tab=='map'?' on':''}" aria-selected="${S.tab=='map'}" data-tab="map">Map</button></div>`;
 const note=`<p class="note">Odds are estimates based on how many hunters at your point level drew each tag in Arizona's ${S.pl=='turkey-s'||S.pl=='jav-s'?'2027 spring':S.pl=='bison'?'2026 fall and 2027 spring':'2026'} draw. How we figure them is under each hunt. Odds above 0 and under 5% are long shots. Hunts with zero odds for your residency aren't shown${S.champ?'':', and CHAMP hunts are hidden (turn them on under More options)'}.${nh.length?` ${nh.length} hunt${nh.length==1?' has':'s have'} no usable draw record and ${nh.length==1?'isn\'t':'aren\'t'} ranked.`:''} Not a guarantee. Always check the AZGFD regulations before you apply.</p>`;
 if(!paid()){
  if(window.RWLong&&RWLong.allLong(r)){
    const best=RWLong.bestFirst(r);
    o.innerHTML=RWLong.banner(azOpts(false))+`<h2 id="lt">Long shots you could still draw</h2><p class="dq">${who}. Words only on the free page.</p>`+RWGate.unlock('../pricing.html')+`<ol class="fl">`+best.map((x,i)=>`<li><button class="fh" data-k="${x.k}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v,x.k)}</span><span class="fd">${esc(azDateLine(AH[x.k]))}</span>${oddsHTML(x.v,'fo',x.k)}${succHTML(x.k,'fs')}${typeof RWHy==='function'?RWHy(x.k,S.res,S.pts):''}</button></li>`).join('')+`</ol>`+note;
    o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));return}
  const samples=RWGate.takePerUnit(r.filter(x=>isSample(x.k)),x=>(AH[x.k].u||[]).filter(u=>u==='7'||u==='1'));
  o.innerHTML=(!r.length&&window.RWLong?RWLong.miss(RWLong.withZero({},0,azSpec())):'')+RWGate.freeShell({count:r.length,species:SP[S.sp].toLowerCase(),who:who+'.',pricing:'../pricing.html',sampleNote:'<b>Sample.</b> Units 7 and 1 only, up to 3 hunts from each. This is not your whole list.',samplesHtml:samples.length?`<ol class="fl">`+samples.map((x,i)=>`<li><button class="fh" data-k="${x.k}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v,x.k)}</span><span class="fd">${esc(azDateLine(AH[x.k]))}</span>${oddsHTML(x.v,'fo',x.k)}${succHTML(x.k,'fs')}${typeof RWHy==='function'?RWHy(x.k,S.res,S.pts):''}</button></li>`).join('')+'</ol>':''});
  o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));return}
 const ban=window.RWGate?RWGate.banner():'';
 if(S.tab=='map'){const mapLead=r.length?`${who}. Units are grouped by AZGFD region, not drawn to scale. ${S.mc=='h'?'The color is the best harvest success':'The color is the best odds'} for a hunt that includes that unit.${hasOTC()?' Purple units have no hunt to draw with your choices but sell an over-the-counter nonpermit-tag (no draw).':''} Tap a unit to see its hunts.`: `${who}. ${window.RWLong?RWLong.mapEmpty('units'):'No units are colored because no hunts match your choices.'}${oR.length?' Purple units have no hunt to draw with your choices but sell an over-the-counter nonpermit-tag (no draw).':''}`;o.innerHTML=ban+lsHead(r,true,r.length)+`${tabs}${mcBar()}<p class="dq">${mapLead}</p>`+xpNote()+youthBox()+fpBox()+mapKey(['No hunt you can draw','(no hunt of this type there, or only hunts with zero odds)'],.55)+mLab()+tiles(r)+
  `<div id="mpanel" class="mp" hidden aria-live="polite"></div>`+
  `<p class="mapcred">This is a list by unit, not a map. For unit boundaries, use AZGFD's official unit maps: ${Object.keys(RG).map(g=>`<a href="${RGU(g)}">Region ${g}</a>`).join(' · ')}.</p>`+note+fpLine()+fbA('maps');wireTabs(o);wireTiles(o,r);fillKey(TK);if(S.mu)pickU(S.mu,r);return}
 const rawList=rowsInOrder(r), base=lsOrder(window.RWTrophy?RWTrophy.refine(rawList):rawList);
 const list=window.RWLong?RWLong.applyVd(base,S.vd):base;
 const vbar=window.RWLong?RWLong.vBar(base,S.vd):'';
 const tNote=window.RWTrophy?RWTrophy.sortNote():'';
 o.innerHTML=ban+lsHead(list,true,r.length)+azSeaBar()+vbar+`${tabs}${sortBar()}${RWDraw.bar(S.ord,pointsMatter())}${window.RWTrophy?RWTrophy.bar(S.sp):''}<p class="dq">${who}. ${tNote||orderLine(sortTxt())} Tap a hunt for details.</p>`+xpNote()+youthBox()+spNote()+otcTop(oR)+
  fpBox()+`<ol class="fl">`+list.slice(0,S.n).map((x,i)=>`<li><button class="fh" data-k="${x.k}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v,x.k)}</span><span class="fd">${esc(azDateLine(AH[x.k]))}</span>${oddsHTML(x.v,'fo',x.k)}${succHTML(x.k,'fs')}${RWHy(x.k,S.res,S.pts)}${window.RWTrophy?RWTrophy.chip(x.k):''}</button>${azPkg(x.k)}</li>`).join('')+`</ol>`+
  (list.length>S.n?`<button class="btn o big2" id="more">Show ${Math.min(25,list.length-S.n)} more (${list.length-S.n} left)</button>`:'')+
  (list.length||!r.length?'':(window.RWTrophy?RWTrophy.emptyNote(rawList.length,list.length):'')||(window.RWLong?RWLong.empty(azOpts(true)):'<p class="dq">No hunts you can draw with these choices.</p>'))+otcSec(oR)+note+fpLine()+fbA('find');
 wireTabs(o);RWDraw.wire(o,v=>{S.ord=v;S.n=25;history.replaceState(st('list'),'',url());showList()});if(window.RWTrophy)RWTrophy.wire(o,()=>{S.n=25;history.replaceState(st('list'),'',url());showList()});if(window.RWLong)RWLong.wireVd(o,v=>{S.vd=v;S.n=25;history.replaceState(st('list'),'',url());showList()});o.querySelectorAll('[data-azsea]').forEach(b=>b.onclick=()=>{S.w=b.dataset.azsea;S.vd='';S.n=25;sync();history.replaceState(st('list'),'',url());showList()});o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));
 if($('more'))$('more').onclick=()=>{S.n+=25;history.replaceState(st('list'),'',url());showList()}
 if($('omore'))$('omore').onclick=()=>{S.on=(S.on||25)+25;showList()};o.querySelectorAll('a.otj').forEach(a=>a.onclick=e=>{e.preventDefault();top2($('otc'))})}
// ===== Map key (same as Colorado and Utah, for unit tiles) =====
// Big swatches with the same verdict words as the hunt cards, drawn the way the tiles are drawn: the same fill colors,
// the light square is the greyed tile (55% over the panel), and the orange outline is the tile you tapped.
const KU='unit';
const KEYB=[['yes','Yes','sure to draw'],['likely','Likely',''],['maybe','Maybe',''],['long','Long shot','']];
const bucket=v=>v>=.995?'yes':v>=.75?'likely':v>=.25?'maybe':v>0?'long':'none';
// ===== Harvest success: sort the list and color the map by it =====
// Harvest success comes only from the agency's own harvest reports (the same number shown on each hunt): hunters who
// took an animal / hunters who hunted, as the agency reports it. A hunt with no official number shows "No data" and sorts last.
// Sorting and map color only reorder or recolor the same hunts you can draw (5% or better); they never add hunts.
function hsv(k){const x=AH[k].hv;return x&&x[3]!=null?x[3]:null}
function hsY(k){const x=AH[k].hv;return x&&x[3]!=null?String(x[0]):''}
function ssn(n){return n!=null&&n<30?`<span class="ssn">${FP?`Only ${n} hunter${n==1?'':'s'}, so this number`:'Fewer than 30 hunters, so this rating'} may not reflect a typical year.</span>`:''}
const hSrc=(s,n)=>`<span class="hsrc">${s}${n!=null?` · ${n.toLocaleString()} hunter${n==1?'':'s'}`:''}</span>`;
function hsLab(k){const y=hsY(k);return `<span class="hsl">Harvest success${y?' · '+y:''}</span>`}
function lsort(r){if(S.so!='h')return r;return [...r].sort((a,b)=>{const x=hsv(a.k),y=hsv(b.k);if((x==null)!=(y==null))return x==null?1:-1;return (y??0)-(x??0)||b.v-a.v||a.k.localeCompare(b.k)})}
function sortTxt(){return S.so=='h'?(FP?'Best harvest success first; hunts with no official harvest number are last.':'Best harvest success first (High, Good, Fair, Low), then best odds; hunts with no official harvest number are last.'):'Best odds first, down to long shots.'}
function segB(id,attr,cur,opts){return `<div class="seg" id="${id}">`+opts.map(([v,t])=>`<button data-${attr}="${v}" class="${cur==v?'on':''}">${t}</button>`).join('')+'</div>'}
function sortBar(){return `<div class="sbar"><span class="lbl">Sort by</span>${segB('soseg','so',S.so,[['','Best draw odds'],['h','Best harvest success']])}${S.so=='h'?`<p class="dq ssnote">${FP?'Numbers':'Ratings'} based on fewer than 30 hunters have a note under them.</p>`:''}</div>`}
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
 it.push({w:'Orange outline',d:`the ${KU} you tapped`,ring:1,st:`background:${MC.bg}`});
 return keyHTML('mkey',`Map key: the color is the best harvest success (`+'AZGFD harvest summaries'+`) among the hunts you can draw in that ${KU}`,it)}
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
function _unusedCtl(m){if(S.mc!='h')return;const c=L.control({position:'topright'});c.onAdd=()=>{const d=L.DomUtil.create('div','hctl');d.textContent='Harvest success';return d};c.addTo(m)}
function hPop(h){if(S.mc!='h')return '';const p=hBest(h);return ` · best harvest success: <b>${hpv(p)}</b>`}
function wireSM(o){o.querySelectorAll('[data-so]').forEach(b=>b.onclick=()=>{S.so=b.dataset.so;history.replaceState(st('list'),'',url());showList()});
 o.querySelectorAll('[data-mc]').forEach(b=>b.onclick=()=>{S.mc=b.dataset.mc;S.mu=null;history.replaceState(st('list'),'',url());showList()})}
const fillSt=(c,op)=>{const n=parseInt(c.slice(1),16),rgb=[n>>16,n>>8&255,n&255].join(',');return op>=1?`background:${c}`:`background:linear-gradient(rgba(${rgb},${op}),rgba(${rgb},${op})),${MC.bg}`};
function keyHTML(id,title,items){return `<div class="mkey" id="${id}" role="group" aria-label="${title}"><p class="mkh">${title}</p><ul>`+
 items.map(x=>`<li${x.b?` data-b="${x.b}"`:''}${x.cls?` class="${x.cls}"`:''}><i class="sw${x.ring?' ring':''}" style="${x.st||''}" aria-hidden="true"></i><span class="mkt"><b>${x.w}</b>${x.d?` <span class="mkd">${x.d}</span>`:''}<span class="mkn"></span></span></li>`).join('')+'</ul></div>'}
function mapKey(noneW,noneOp){if(S.mc=='h')return hKey(noneW,noneOp);const it=KEYB.map(([b,w,d])=>({b,w,d,st:fillSt(MC[b],1)}));
 it.push(...otcKey());it.push({b:'none',w:noneW[0],d:noneW[1],st:fillSt(MC.none,noneOp)});
 it.push({w:'Orange outline',d:`the ${KU} you tapped`,ring:1,st:`background:${MC.bg}`});
 return keyHTML('mkey',`Map key: the color is your best odds in that ${KU}`,it)}
// After the tiles draw: how many tiles are in each color (the Special areas tile counts too). A color with none says so.
function fillKey(cnt){document.querySelectorAll('#mkey li[data-b]').forEach(li=>{const n=cnt[li.dataset.b]||0,s=li.querySelector('.mkn');
 li.classList.toggle('zero',!n);s.textContent=n?` · ${n} ${KU}${n==1?'':'s'}`:li.dataset.b=='none'?` · none`:` · none on this map with your choices`});
 window.__KEY=cnt}
let TK={};
// ===== Unit tiles by AZGFD region (no boundary data is used) =====
function byUnit(r){const m={};r.forEach(x=>{const h=AH[x.k];(h.u.length?h.u:['SP']).forEach(u=>(m[u]=m[u]||[]).push(x))});return m}
let OU={};
function tiles(r){const bu=byUnit(r);TK={};OU={};otcRows().forEach(x=>(OU[x.u]=OU[x.u]||[]).push(x));const tk=(h,u)=>{const b=h?ubk(h):OU[u]?'otc':'none';TK[b]=(TK[b]||0)+1};const pu=new Set();AHk.forEach(k=>{const h=AH[k];if(plOK(h))(h.u.length?h.u:['SP']).forEach(u=>pu.add(u))});
 let s='<div class="rgs" id="tiles">';for(const g of Object.keys(RG)){const us=RG[g].split(' ');
  s+=`<div class="rg"><p class="rgt">${RGN[g]}</p><div class="ut">`+us.map(u=>{const h=bu[u],oo=!h&&OU[u];const c=h?ucol(h):oo?MC.otc:MC.none;tk(h,u);const tc=h&&S.mc=='h'&&['hf','hl'].includes(ubk(h))?';color:#10233D;text-shadow:none':'';return `<button class="un${h||oo?'':' off'}${oo?' uo':''}" data-u="${u}" style="background:${c}${tc}" ${h||oo?'':'disabled'} aria-label="Unit ${u}${h?': '+h.length+' hunt'+(h.length==1?'':'s'):oo?': over the counter':''}">${u}</button>`}).join('')+'</div></div>'}
 if(pu.has('SP')||OU.SP){const h=bu.SP,oo=!h&&OU.SP;tk(h,'SP');s+=`<div class="rg"><p class="rgt">Special hunt areas (named areas, see the hunt's notes)</p><div class="ut"><button class="un wide${h||oo?'':' off'}${oo?' uo':''}" data-u="SP" style="background:${h?ucol(h):oo?MC.otc:MC.none}" ${h||oo?'':'disabled'}>Special areas</button></div></div>`}
 return s+'</div>'}
function wireTiles(o,r){o.querySelectorAll('.un[data-u]').forEach(b=>b.onclick=()=>{pickU(b.dataset.u,r);const pn=$('mpanel'),bb=pn.getBoundingClientRect();if(bb.top>innerHeight-80)scrollBy({top:bb.top-innerHeight*.45,behavior:'instant'})})}
function otcPop(u){const oh=OU[u];return oh&&oh.length?`<p class="mps">Over the counter here (no draw): ${oh.length} nonpermit-tag hunt${oh.length==1?'':'s'}</p><ul>`+oh.map(x=>`<li><div class="mh mo">${otcDot()}<b>Over the counter</b> · ${esc(x.r.legal)} · ${WN[x.r.w]}<span>${u=='SP'?esc(x.r.area)+' · ':''}Season ${ADT(x.r.d)} · ${x.r.t}</span></div></li>`).join('')+'</ul>':''}
function pickU(u,r){const h=byUnit(r)[u]||[];if(!h.length&&!OU[u])return;S.mu=u;document.querySelectorAll('.un.sel').forEach(x=>x.classList.remove('sel'));const b=document.querySelector(`.un[data-u="${u}"]`);if(b)b.classList.add('sel');
 const pn=$('mpanel');pn.hidden=false;const reg=u=='SP'?null:Object.keys(RG).find(g=>RG[g].split(' ').includes(u));
 pn.innerHTML=`<p class="mpt">${u=='SP'?'Special hunt areas':'Unit '+u} · ${h.length?uLead(h,VERD):otcDot()+'<b>Over the counter</b>'}</p><p class="mps">${h.length?`${h.length} hunt${h.length==1?'':'s'} you can draw here`:'No hunt you can draw here with your choices'}${u=='SP'?'':` · <a href="${gmu(u)}">AZGFD Unit ${u} page</a>`}</p><ul>`+h.map(x=>{const d=AH[x.k];
  return `<li><button class="mh" data-k="${x.k}">${vdot(x.v)}<b>${d.n}</b> · ${VERD(x.v)}${FP?' · '+pct(x.v):''}<span>${hLi(x.k)}${esc(d.legal)} · ${esc(d.area)} · ${WN[d.w]} · ${esc(d.d)}</span></button></li>`}).join('')+'</ul>'+otcPop(u);
 pn.querySelectorAll('.mh').forEach(b=>b.onclick=()=>openHunt(b.dataset.k));const s0=history.state;if(s0&&s0.v=='list')history.replaceState(st('list'),'',url())}
function wireTabs(o){wireSM(o);o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(S.tab==b.dataset.tab)return;S.tab=b.dataset.tab;S.mu=null;history.pushState(st('list'),'',url());showList();top2($('out'))})}
function how(h){const t=how0(h);return FP?t:t.replace(' The table below is the actual '+DRN[h.dr]+'.','')}
function how0(h){return `<p class="how"><b>How Arizona draws this hunt:</b> up to 20% of the tags${h.sp=='sheep'||h.sp=='bison'?' (for bighorn sheep and bison, 20% of all tags statewide)':''} go first to applicants with bonus points who list the hunt as 1st or 2nd choice, starting with the most points. All other tags are drawn at random. Each application gets one random number plus one more for each bonus point (bonus, loyalty and hunter education points all count), and only the lowest number is used, so points help in both steps (Rule R12-4-114(C)(2), reprinted in ${bk('F','PDF page 93')}). Your odds above are an estimate for the ${nextDraw(h)}, taken from AZGFD's Bonus Point Report for the ${DRN[h.dr]}. We take the tags AZGFD gave ${S.res=='res'?'residents':'nonresidents'} at your point level and divide by every ${S.res=='res'?'resident':'nonresident'} at that level who put this hunt as 1st or 2nd choice. We count 2nd choices too because Arizona hands out tags to both in the same draw, so this keeps the guess on the safe side. More points never hurt, so if a higher point level came out worse than a lower one, we even them out. If nobody at your level drew but some ${S.res=='res'?'residents':'nonresidents'} did at other levels, we call it a long shot, not zero. The table below is the actual ${DRN[h.dr]}.</p>`}
function showDetail(k){if(!paid()&&!isSample(k)){showList();return}const h=AH[k],v=odds(k),o=$('detail');$('out').hidden=true;o.hidden=false;const b=h.od&&h.od[S.res];
 let lad='',sure='',tbl='',cap='';
 if(b&&!paid())tbl=window.RWTags?RWTags.locked('../pricing.html'):`<p class="note fpx">Who applied and who drew, by point level, is in the Research Pass.</p>`;
 else if(b&&(!FP||!h.raw||!h.raw[S.res]))tbl=window.RWTags?RWTags.missing('The Arizona file on this page has a band for each point level. It does not list how many people applied or drew.'):'';
 else if(b){const raw=h.raw[S.res];const mx=Math.min(MAXP,Math.max(S.pts,...Object.keys(raw).map(Number),0)+2);const ks=[...Array(mx+1).keys()];
  lad=`<p class="lh">Odds by points (estimate)</p><div class="lad">`+ks.map(n=>{const z=b.o[n];return `<div class="lr${n==Math.min(S.pts,MAXP)?' on':''}"><span class="ln">${n} pts</span><span class="lb"><i style="width:${Math.max(Math.round(z*100),1)}%"></i></span><span class="lz">${pct(z)}</span></div>`}).join('')+'</div>';
  const s=b.o.findIndex(z=>z>=.995);sure=`<p class="dq"><b>${s>=0?`Our estimate: about ${s} point${s==1?'':'s'} to be sure to draw.`:'No point level is a sure draw in our estimate.'}</b></p>`;
  const rows=Object.entries(raw).map(([p,x])=>[+p,x]).sort((a,c)=>c[0]-a[0]);const q=b.q;
  const howOf=x=>x[2]>0&&x[1]>x[2]?'Points and random':x[2]>0?'Points':'Random';
  const bonusPts=rows.filter(([,x])=>x[2]>0).map(([p])=>p);
  const bonusMin=bonusPts.length?Math.min(...bonusPts):null;
  // "Where the tags went" table. raw rows: [1st-choice applied, drew (bonus + 1-2 pass), bonus-pass drew, 2nd-choice applied].
  // The 4th number was added Dec 9, 2026. While the old 3-number rows are still in the members file, show the old Applied column.
  const has2=rows.length>0&&rows.every(([,x])=>x.length>=4&&Number.isFinite(x[3]));
  const who2=S.res=='res'?'resident':'nonresident';
  const num=n=>Number(n).toLocaleString();
  const head=has2?'<tr><th>Points</th><th>1st<br>choice</th><th>2nd<br>choice</th><th>Drew</th><th>How</th></tr>':'<tr><th>Points</th><th>Applied</th><th>Drew</th><th>How</th></tr>';
  const body=rows.map(([p,x])=>`<tr${p==S.pts?' class="on"':''}><td>${p}</td><td>${num(x[0])}</td>${has2?`<td>${num(x[3])}</td>`:''}<td>${num(x[1])}</td><td>${howOf(x)}</td></tr>`).join('');
  tbl=`<h3>Where the ${who2} tags went (${DRN[h.dr]})</h3><p class="dq">${bonusMin==null?'No tag in this table went out in the bonus-point pass.':`The bonus-point pass went to hunters with ${bonusMin} or more points.`} Other tags are drawn at random. Past years are not shown.</p><table class="dt azc">`+head+body+'</table>'+
   `<p class="note">${has2?'Applied counts hunters who listed this hunt 1st or 2nd, since Arizona looks at both in the first two rounds. ':''}"Drew" counts tags issued in the bonus pass and the 1st/2nd-choice pass to applicants at each point level${has2?'':', so it can include a few who listed this hunt 2nd'}. ${S.res=='res'?'Residents':'Nonresidents'} drew ${(q.bonus+q.p12).toLocaleString()} of the ${h.T0.toLocaleString()} tags in the ${DRN[h.dr]}. Points include bonus, loyalty and hunter education points (AZGFD's "group bonus points"). Source: ${rep(h.dr)}.${h.idm=='n'&&h.dr!='S'?' AZGFD\'s 2026 spring booklet isn\'t posted, so we matched this hunt to the 2026 draw by hunt number and permit count.':''}</p>`;
  if(h.nrc)cap=`<p class="note"><b>Nonresident cap changes in 2027.</b> Under the amended Rule R12-4-114(E)(2), in effect July 1, 2026, nonresidents can get no more than ${h.nrc.new} of this hunt's ${h.T} tags. In the 2026 draw the limit was ${h.nrc.old}. Our estimate uses the new cap.</p>`}
 const f=fee(h);const bk2=S.tab=='map'?'← Back to my map':'← Back to my list';
 o.innerHTML=`<button class="btn big2" id="back">${bk2}</button>
 <div class="yo"><p class="yt">Your odds</p><p class="tg">${title(k)}</p><div class="vd">${vdot(v??0)}${verdictLine(v,k)}</div>${v==null?'':`<p class="note azest">${AZ_EST}</p>`}${RWHy(k,S.res,S.pts)}${v==null?`<p class="dq">${esc(h.why||'No draw record for this hunt.')}</p>`:oddsHTML(v,'fo',k)}${sure}${succHTML(k,'fs')}${window.RWTrophy?RWTrophy.block(k):''}${RWQuota.html('az',k,FP)}${h.hv?`<p class="note hvn">Hunter success comes from AZGFD's <a href="${SRC.hv[h.hv[4]]}">${h.hv[0]} harvest summary</a> (hunt ${h.hv[5]} that year, same units and hunt type). ${FP?'Numbers are':'The rating is based on numbers'} from hunter questionnaires.</p>`:''}${h.t=='champ'?'<p class="dq">CHAMP hunts need a Challenged Hunter Access/Mobility Permit (Rule R12-4-217).</p>':''}</div>
 ${how(h)}${lad}${tbl}${cap}
 <h3>Season</h3><div class="yr"><b>${esc(h.d)}</b><span>${esc(h.sect)}</span></div>${h.nt?`<p class="note">Hunt notes ${esc(h.nt)} in the booklet apply (special restrictions, access, closures).</p>`:''}
 <h3>Tag fee</h3><div class="yr"><b>Resident</b><span>${money(f[0])}</span></div><div class="yr"><b>Nonresident</b><span>${money(f[1])}</span></div><p class="note">Includes the $13 resident / $15 nonresident application fee. You also need a hunting or combination license before you apply ($37 resident hunting, $57 resident combination, $160 nonresident combination, $5 youth combination). ${h.t=='youth'?'Youth-only price. ':''}Source: ${bk('F','PDF page 7')}.</p>
 <h3>Where this hunt is</h3><p class="dq">${esc(h.area)}</p><p>${h.u.map(u=>`<a class="chip" href="${gmu(u)}">Unit ${u}</a>`).join(' ')}</p><p class="note">Unit links go to AZGFD's own unit pages and maps. ${h.u.length?'':'This hunt uses a named hunt area; see the hunt notes in the booklet for its boundary. '}</p>
 <p><button class="btn o" id="vsm">See units on the unit list</button></p>
 <p class="note">Hunt number <b>${h.n}</b> (${DRAW[h.dr]}), listed in ${bk(h.dr,h.pg)}. Estimates from AZGFD's past draw and harvest reports, not a guarantee. Check the AZGFD regulations before you apply.</p>
 <p><a class="btn" href="../packages.html">Scouting help for this hunt</a></p>${fbA('find')}<button class="btn big2" id="back2">${bk2}</button>`;
 $('back').onclick=$('back2').onclick=goBack;$('vsm').onclick=()=>{S.tab='map';S.mu=h.u[0]||'SP';history.pushState(st('list'),'',url());showList();top2($('out'))};top2(o)}
const fbA=about=>`<p class="fbk"><a class="fbl" href="../feedback.html?about=${about}" data-about="${about}">Something off? Tell us</a></p>`;
const top2=e=>RWGate.scrollBelow(e);
const st=(v,k)=>({v,k,sk:SK,eao:elkAnyOnly?1:0,sp:S.sp,pl:S.pl,res:S.res,pts:S.pts,w:S.w,sx:S.sx,unit:S.unit,so:S.so,mc:S.mc,ord:S.ord,yo:S.yo,champ:S.champ,n:S.n,tab:S.tab,mu:S.mu,wide:wide?1:0,y:v=='list'?scrollY:0});
const oddsAt=(k,r,p,y)=>{const o={res:S.res,pts:S.pts,yo:S.yo};S.res=r;S.pts=p;S.yo=y;try{return odds(k)}finally{Object.assign(S,o)}};
const url=k=>{const u=new URLSearchParams({sp:S.sp=='sheep'&&SK?'sheep-'+SK:S.sp,pl:S.pl,r:S.res,p:S.pts});if(S.w)u.set('w',S.w);if(S.sx)u.set('sx',S.sx);if(wide)u.set('wide',1);if(S.unit)u.set('unit',S.unit);if(S.so)u.set('so',S.so);if(S.mc)u.set('mc',S.mc);if(S.ord)u.set('ord',S.ord);if(S.yo)u.set('kid',1);if(S.champ)u.set('champ',1);if(k)u.set('h',k);if(S.tab=='map')u.set('tab','map');if(S.mu&&S.tab=='map')u.set('u',S.mu);if(window.RWGate)RWGate.stamp(u);if(window.RWTrophy)RWTrophy.stamp(u);return '?'+u+'#'+(k?'hunt':S.tab=='map'?'map':'list')};
let fromList=false;
function openHunt(k){history.replaceState(st('list'),'',url());history.pushState(st('detail',k),'',url(k));fromList=true;showDetail(k)}
function goBack(){if(fromList)history.back();else{history.replaceState(st('list'),'',url());showList();top2($('out'))}}
function apply(s){if(s.sk!==undefined)SK=s.sk||'';elkAnyOnly=!!s.eao;Object.assign(S,{sp:s.sp,pl:s.pl,res:s.res,pts:+s.pts,w:s.w||'',sx:s.sx||'',unit:s.unit||'',so:s.so=='h'?'h':'',mc:s.mc=='h'?'h':'',ord:RWDraw.ordOf(s.ord),yo:+s.yo||0,champ:+s.champ||0,n:+s.n||25,tab:s.tab=='map'?'map':'list',mu:s.mu??null});wide=!!s.wide;sync()}
function litSex(){
  if(wide)return '';
  if(S.sx==='M'||S.sx==='F')return S.sx;
  const hasM=poolHasExact(S.pl,'M'), hasF=poolHasExact(S.pl,'F');
  if(hasM&&!hasF)return 'M';
  if(hasF&&!hasM)return 'F';
  return null;
}
function markSex(){
  const lit=litSex(), seg=$('sxseg');
  if(!seg)return;
  seg.querySelectorAll('[data-sx]').forEach(b=>b.classList.toggle('on', lit===null?b.dataset.sx==='':b.dataset.sx===lit));
}
const wsOf=pl=>[...new Set([...AHk.filter(k=>AH[k].pool==pl).map(k=>AH[k].w),...Object.keys(XP[pl]||{})])];
function sync(){if(elkAll()&&!wide&&!S.sx){if(S.pl=='elk-cow'||S.pl=='deer-al')S.sx='F';else if(S.pl=='elk-any')elkAnyOnly=true;else S.sx='M'}if(S.sp!='elk')elkAnyOnly=false;const av=sxAvail(S.sp);if(window.RWLong&&RWLong.sexParam)S.sx=RWLong.sexParam(S.sx);if(S.sx&&!av.includes(S.sx))S.sx='';const sp2=S.sp=='bear'?[]:poolsOf(S.sp);if(S.sp!='bear'&&(!PL[S.pl]||PL[S.pl][0]!=S.sp))S.pl=sp2[0];if(!wide&&S.sx&&S.sp!='bear'&&!poolHasExact(S.pl,S.sx)){const next=pickSexPool(S.sp,S.sx);if(next)S.pl=next}
 const bear=S.sp=='bear';$('form2').hidden=bear;
 if(!bear){const pick=window.RWLong&&RWLong.sexButtons?RWLong.sexButtons(S.sp,S.sx,av):null;
 if(pick){S.sx=pick.sx;if($('sxbox'))$('sxbox').hidden=!pick.shown;$('sxseg').innerHTML=pick.html;$('sxnote').textContent=pick.note;}
 else{$('sxseg').innerHTML=['',...av.filter(x=>x!=='E')].map(x=>`<button type="button" data-sx="${x}" class="${S.sx==x?'on':''}">${window.RWLong?RWLong.sexLabel(S.sp,x):SXN[x]}</button>`).join('');$('sxnote').textContent='';if($('sxbox'))$('sxbox').hidden=!(av.includes('M')&&av.includes('F'));}
 // Empty sex is not "show every hunt type". Light the sex this hunt type actually returns.
 // Show me all stays lit only when wide is on.
 markSex();
 $('sxseg').querySelectorAll('[data-sx]').forEach(b=>b.onclick=()=>{S.sx=b.dataset.sx;S.vd='';wide=!S.sx;elkAnyOnly=false;sync()});
  // Hide a hunt type that is youth-only when the hunter is not a youth (for example fall javelina).
  const sp2v=sp2.filter(k=>S.yo||AHk.some(x=>AH[x].pool==k&&AH[x].t!=='youth'));if(!wide&&!elkAll()&&sp2v.length&&!sp2v.includes(S.pl)){S.pl=sp2v[0]}
  $('pools').innerHTML=sp2v.map(k=>`<button data-pl="${k}" class="${!wide&&k==S.pl?'on':''}">${PSHORT[k]}</button>`).join('');
  $('pools').querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{S.pl=b.dataset.pl;S.w='';wide=false;sync()});
  if($('plbox'))$('plbox').hidden=elkAll()||(S.sp=='sheep'&&!!SK)||sp2v.length<=1;
  azRenumber();
  const n=wide?AHk.filter(k=>AH[k].sp==S.sp&&(AH[k].t!=='youth'||S.yo)&&(AH[k].t!=='champ'||S.champ)).length:AHk.filter(k=>AH[k].pool==S.pl).length;$('pnote').textContent=wide?`Showing every hunt type for this animal. ${n} draw hunt${n==1?'':'s'} in the current AZGFD booklet. Pick a hunt type below to narrow the list.`:`${PL[S.pl][1]}: ${n} draw hunt${n==1?'':'s'} in the current AZGFD booklet. Uses your ${SP[S.sp].toLowerCase()} bonus points.`;
  const ws=elkAll()?[...new Set(AHk.filter(k=>AH[k].sp==S.sp&&plOK(AH[k])&&sxOK(k)).map(k=>AH[k].w))]:wsOf(S.pl);
  // Drop a weapon that has no drawable hunt for this residency (for example archery turkey for out of state).
  const wsLive=ws.filter(w=>AHk.some(k=>{const h=AH[k];const inPick=elkAll()?h.sp==S.sp&&plOK(h)&&sxOK(k):(h.pool==S.pl||(XP[S.pl]||{})[w]==h.pool);return inPick&&h.w==w&&(h.t!=='youth'||S.yo)&&oddsAtPts(k,MAXP)>0}));ws.length=0;ws.push(...wsLive);if(S.w&&!ws.includes(S.w))S.w='';
  if($('wbox'))$('wbox').hidden=ws.length<2;$('wseg').innerHTML=`<button data-w="" class="${S.w==''?'on':''}">All hunts</button>`+['R','A','M','H','S'].filter(w=>ws.includes(w)).map(w=>`<button data-w="${w}" class="${S.w==w?'on':''}">${{R:'General',A:'Archery',M:'Muzzleloader',H:'HAM',S:'Shotgun shooting shot'}[w]}</button>`).join('');
  $('wseg').querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{S.w=b.dataset.w;sync()})}
 document.querySelectorAll('[data-sp]').forEach(x=>x.classList.toggle('on',x.dataset.sp==(S.sp=='sheep'&&SK?'sheep-'+SK:S.sp)));document.querySelectorAll('[data-res]').forEach(x=>x.classList.toggle('on',x.dataset.res==S.res));
 document.querySelectorAll('[data-yo]').forEach(x=>x.classList.toggle('on',+x.dataset.yo==S.yo));$('pv').textContent=S.pts;$('champ').checked=!!S.champ;if($('ynote'))$('ynote').hidden=!S.yo;
 if(unitCtl){unitCtl.refresh();const el=$('unitq');if(el&&el.value!==S.unit)unitCtl.set(S.unit)}}
document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a.fbl');if(a)a.href='../feedback.html?about='+a.dataset.about+'&from='+encodeURIComponent(location.href)},true);
addEventListener('popstate',e=>{if(window.RWTrophy)RWTrophy.read();const s=e.state;if(!s){$('out').hidden=true;$('detail').hidden=true;return}apply(s);
 if(s.v=='detail'){fromList=false;showDetail(s.k)}else{showList();requestAnimationFrame(()=>scrollTo(0,s.y||0))}});
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{const v=b.dataset.sp;SK=v=='sheep-d'?'d':v=='sheep-rm'?'rm':'';S.sp=SPUI(v);S.w='';wide=false;S.sx='';elkAnyOnly=false;sync()});
function plboxHidden(){return !!($('plbox')&&$('plbox').hidden)}
function azRenumber(){const hide=plboxHidden();document.querySelectorAll('.dox .lbl').forEach(l=>{if(!l.dataset.n0||(l.dataset.n1!==undefined&&l.textContent!==l.dataset.n1))l.dataset.n0=l.textContent;const m=l.dataset.n0.match(/^(\d+)\.\s*(.*)$/);if(!m)return;let n=+m[1];if(hide&&n>3)n--;l.textContent=n+'. '+m[2];l.dataset.n1=l.textContent})}
document.querySelectorAll('[data-res]').forEach(b=>b.onclick=()=>{S.res=b.dataset.res;sync()});
document.querySelectorAll('[data-yo]').forEach(b=>b.onclick=()=>{S.yo=+b.dataset.yo;sync()});
$('champ').onchange=()=>{S.champ=$('champ').checked?1:0};
const step=x=>{S.pts=Math.max(0,Math.min(MAXP,S.pts+x));$('pv').textContent=S.pts};$('pm').onclick=()=>step(-1);$('pp').onclick=()=>step(1);
$('go').onclick=()=>{S.n=25;S.on=0;S.mu=null;history.pushState(st('list'),'',url());showList();top2(document.getElementById('nomatch')||$('out'))};
unitCtl=RWUnit.bind({input:$('unitq'),clear:$('unitclr'),list:$('unitlist'),submit:()=>$('go').click(),onChange:v=>{S.unit=v},getUnits(){const s=[];const seen=new Set();for(const k of AHk){if(AH[k].sp!=S.sp||!sheepOK(AH[k]))continue;for(const u of azUnits(k)){const x=String(u);if(!x||seen.has(x)||x.length>24)continue;seen.add(x);s.push(x)}}return s}});
if(Q.get('sp')){const qs=Q.get('sp');SK=qs=='sheep-d'?'d':qs=='sheep-rm'?'rm':qs=='sheep'?(Q.get('pl')=='sheep-rm'?'rm':'d'):'';const sp0=SPUI(qs);const sp=SP[sp0]?sp0:'elk',pl=sp=='bear'?'':(PL[Q.get('pl')]&&PL[Q.get('pl')][0]==sp?Q.get('pl'):poolsOf(sp)[0]);
 apply({sp,pl,res:Q.get('r')=='nonres'?'nonres':'res',pts:Math.max(0,Math.min(MAXP,+Q.get('p')||0)),w:'RAMHS'.includes(Q.get('w')||'-')?Q.get('w'):'',sx:(window.RWLong&&RWLong.sexParam?RWLong.sexParam(Q.get('sx')||''):((Q.get('sx')==='E')?'':Q.get('sx')||'')),unit:Q.get('unit')||'',so:Q.get('so')=='h'?'h':'',mc:Q.get('mc')=='h'?'h':'',ord:RWDraw.ordOf(Q.get('ord')),yo:Q.get('kid')?1:0,champ:Q.get('champ')?1:0,wide:Q.get('wide')?1:0,n:25,tab:Q.get('tab')=='map'||location.hash=='#map'?'map':'list',mu:Q.get('u')});
 const h=Q.get('h');history.replaceState(st('list'),'',url());if(h&&AH[h]&&plOK(AH[h])&&(paid()||isSample(h))){history.pushState(st('detail',h),'',url(h));fromList=true;showDetail(h)}else showList()}
sync();
window.__AZ={otcRows,OU:()=>OU,FP,oddsAt,hWhat,XP,plOK,wsOf,hsv,lsort,hbk,hBest,ranked,odds,SX,sxAvail,S,MC,vcol,fee,noHist};
window.RWFindRefresh=function(){const det=$('detail'),out=$('out');if(det&&!det.hidden)return;if(out&&!out.hidden)showList()};
window.__DRAW={max:MAXP,pointsMatter,contexts(){const out=[];for(const pl of Object.keys(PL))for(const res of ['res','nonres'])out.push({id:pl+' '+res,apply(){Object.assign(S,{sp:PL[pl][0],pl,res,w:'',sx:'',unit:'',so:'',ord:'',yo:0,champ:0})}});out.push({id:'bear res',apply(){Object.assign(S,{sp:'bear',pl:'',res:'res',w:'',sx:'',unit:'',so:'',ord:'',yo:0,champ:0})}});return out},setPts(p){S.pts=p},list(){return ranked()},ordered(dir){const prev=S.ord;S.ord=dir;try{return rowsInOrder(ranked())}finally{S.ord=prev}},measure:rowMeasure,tie};
})();
