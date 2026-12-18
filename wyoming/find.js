// Find Your Hunt: Wyoming. Same verdict words as the Colorado, Utah and Arizona tools.
// Preference-point odds are WGFD's printed 2026 1st-choice success odds.
// Random odds are an estimate: random-draw licenses / 1st-choice applicants in the matching WGFD report, capped at 100%.
// A point holder's chance is printed point-pool odds + (1 - those odds) x the random estimate.
// One point above the highest printed total is treated as a draw when that top group still had licenses left. That step is an estimate.
// Resident elk, deer and pronghorn, cow/calf, doe/fawn, mountain goat and bison are the random estimate only.
// The public file stores verdict bands only (1, .75, .25, .05, .01, 0). Exact quotas, applicant counts and unrounded odds are not in it.
// window.RW_FP shows the stored chance and the raw table when a Research Pass record has raw fields.
(function(){
const FP=window.RW_FP===true && typeof WH==='object' && Object.values(WH).some(h=>h&&h.raw);
const fpBox=()=>(FP||window.RW_FP===true)?'':`<aside class="fpbox rw-fp-cta" aria-label="What the Research Pass adds"><p class="fpt">What the Research Pass adds on top of this list</p><ul><li>Exact draw odds, where we have published them, for every state on the site</li><li>A multi-year look where we have the years</li></ul><p class="fpp">This page shows a verdict band, not an exact percentage. Exact percentages are not in the public file. Research Pass: $29.99 a year. Founding Hunter: $19.99 a year for the first 200 members, locked as long as you keep renewing.<span class="rw-offer" data-pricing="../pricing.html" data-kind="aside"></span></p><p class="renew">Founding Hunter price: renews every year at $19.99, locked as long as you keep renewing. Regular price: renews every year at $29.99. You can cancel anytime from your account.</p></aside>`;
const fpLine=()=>(FP||window.RW_FP===true)?'':`<p class="fpl rw-fp-cta">Exact percentages are not on this free file. They come with the Research Pass where we have published them<span class="rw-offer" data-pricing="../pricing.html" data-kind="paren"></span></p>`;
const paid=()=>window.RWGate?RWGate.paid():FP;
const isSample=k=>{const a=WH[k]&&WH[k].area;return a==='100'||a==='102'};
const $=id=>document.getElementById(id);const Q=new URLSearchParams(location.search);
const M=WY_META;
let S={sp:'elk',dk:'',res:'res',dr:'nr',pts:0,sx:'',sea:'',unit:'',red:1,gen:1,n:25,focus:'',ord:'',tab:'list',ol:null};
let unitCtl=null;
const SP={elk:'Elk',deer:'Deer',pronghorn:'Pronghorn',moose:'Moose',sheep:'Bighorn sheep',goat:'Mountain goat',bison:'Bison'};
const PTSP=new Set(['moose','sheep']);   // residents use points too
const NRPTS=new Set(['elk','deer','pronghorn','moose','sheep']);
const HAS_SPECIAL=new Set(['elk','deer','pronghorn']);
const VERD=v=>v>=.995?"YES, you'll draw":v>=.75?'LIKELY':v>=.25?'MAYBE':v>0?'LONG SHOT':'NOT THIS YEAR';
const pct=v=>{const r=Math.round(v*100);return v>0&&r==0?'under 1%':v<1&&r==100?'over 99%':r+'%'};
const vcolList=[[.995,'#263E2C'],[.75,'#6F7F4F'],[.25,'#C4B28C'],[.05,'#D2501F']];
const vcol=v=>v>0&&v<.05?'#D2501F':(vcolList.find(c=>v>=c[0])||[0,'#E8E0D2'])[1];const vdot=v=>`<i class="vdot" style="background:${vcol(v)}"></i>`;
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const WK=Object.keys(WH);
const SXN={'':'Any',M:'Male',F:'Female',E:'Either sex'};
const SXW={elk:{M:'antlered (bull)',F:'antlerless or cow/calf',E:'any elk'},deer:{M:'antlered (buck)',F:'antlerless or doe/fawn',E:'any deer'},pronghorn:{M:'buck',F:'doe/fawn',E:'any pronghorn'},moose:{M:'antlered (bull)',F:'antlerless',E:'any moose'},sheep:{M:'ram',E:'any bighorn sheep'},goat:{E:'any mountain goat'},bison:{F:'female or calf',E:'any bison'}};
const pool=()=>S.res=='res'?'res':(HAS_SPECIAL.has(S.sp)?S.dr:'nr');
const usesPts=()=>S.res=='res'?PTSP.has(S.sp):NRPTS.has(S.sp);
const MAXP=()=>M.maxp[S.sp]||0;
function band(k){const h=WH[k];if(!h)return null;const b=h.od[pool()]||null;if(!b)return null;return b.o[Math.min(S.pts,b.o.length-1)]}
const isGen=h=>h.type==''||/GENERAL/.test(h.desc);
// Deer split: mule deer or whitetail from the WGFD license description. Any-deer and general licenses show under both.
const deerKind=h=>{const d=String(h.desc||'');const w=/white-tail/i.test(d),m=/mule/i.test(d);return w&&!m?'w':m&&!w?'m':'b'};
const dkOk=h=>!(h.sp==='deer'&&S.dk)||deerKind(h)==='b'||deerKind(h)===S.dk;
const spLabel=()=>S.sp==='deer'&&S.dk?(S.dk==='m'?'Mule deer':'Whitetail'):SP[S.sp];
function sexOk(sx){if(!S.sx)return true;if(sx==S.sx)return true;return (sx=='E'||sx==''||sx==null)&&S.sx!='E'}
function seaBook(){return typeof WY_SEASONS==='undefined'?null:(WY_SEASONS[S.sp==='pronghorn'?'antelope':S.sp]||null)}
function seaRows(h){
  const book=typeof WY_SEASONS==='undefined'?null:WY_SEASONS[h.sp==='pronghorn'?'antelope':h.sp];
  if(!book||!/^\d+$/.test(String(h.area)))return [];
  const key=String(parseInt(h.area,10))+'|'+(h.type||'');
  let rows=(book[key]||[]).slice();
  const priv=/private|valid on/i.test(h.desc||'');
  const pub=rows.filter(r=>priv?r.p: !r.p);
  if(pub.length)rows=pub;
  if(h.sx){
    const hit=rows.filter(r=>!r.sx||r.sx===h.sx);
    const extra=rows.filter(r=>!r.q&&!hit.includes(r));
    if(hit.length)rows=hit.concat(extra);
  }
  const seen=new Set();
  return rows.filter(r=>{const id=[r.archery,r.o,r.c,r.lim].join('|');if(seen.has(id))return false;seen.add(id);return true});
}
function seaMatch(h){
  if(!S.sea)return true;
  const rows=seaRows(h);
  if(!rows.length)return false;
  if(S.sea==='archery')return rows.some(r=>r.archery);
  return rows.some(r=>r.b===S.sea);
}
function dateLine(h){
  const rows=seaRows(h);
  if(!rows.length)return 'Dates: see WGFD regulations';
  return '2026 dates: '+rows.map(r=>(r.archery?'Archery ':'')+r.o+' to '+r.c+(r.lim?', '+r.lim.toLowerCase():'')).join('. ');
}
function seaBar(){
  const items=[['','All'],['archery','Archery'],['early','Early'],['regular','Regular'],['late','Late']];
  return `<div class="vbar" role="group" aria-label="Season">${items.map(([k,w])=>`<button type="button" class="vb${S.sea===k?' on':''}" data-sea="${k}">${w}</button>`).join('')}</div><p class="dq">2026 dates. Early opens before Oct 1. Regular opens in October. Late opens Nov 1 or later.</p>`;
}
function ok(k){const h=WH[k];if(h.sp!=S.sp)return false;if(!dkOk(h))return false;if(!sexOk(h.sx))return false;if(!seaMatch(h))return false;if(!RWUnit.hit([h.area],S.unit))return false;if(!S.red&&h.cls=='reduced')return false;if(!S.gen&&isGen(h))return false;if(pool()=='nrs'&&h.cls=='reduced')return false;return true}
function tie(a,b){const d=RWUnit.sortNum([WH[a.k].area])-RWUnit.sortNum([WH[b.k].area]);if(d)return d;const ta=String(WH[a.k].type),tb=String(WH[b.k].type);if(ta!==tb)return ta<tb?-1:1;return a.k.localeCompare(b.k)}
function ranked(){const rows=WK.filter(k=>{if(!ok(k))return false;const v=band(k);return v!=null&&v>0}).map(k=>({k,v:band(k)}));
 return RWDraw.byDraw(rows,row=>RWDraw.spanBand(row.k,pool(),usesPts()?S.pts:''),row=>row.v,tie)}
function bandAtPts(k,pts){const h=WH[k];if(!h)return null;const b=h.od[pool()];if(!b)return null;return b.o[Math.min(pts,b.o.length-1)]}
function rowMeasure(x){return RWDraw.measure(p=>bandAtPts(x.k,p),S.pts)}
function orderRows(r){if(S.ord==='hard'||S.ord==='easy')return RWDraw.order(r,S.ord,rowMeasure,tie);if(S.focus!='land')return r;return [...r].sort((a,b)=>RWLand.rank(wyBand(b.k))-RWLand.rank(wyBand(a.k))||b.v-a.v||a.k.localeCompare(b.k,undefined,{numeric:true}))}
const below=()=>WK.filter(k=>ok(k)&&band(k)===0).length;
const TN={1:'Type 1',2:'Type 2',3:'Type 3',4:'Type 4',5:'Type 5',6:'Type 6',7:'Type 7',8:'Type 8',9:'Type 9',0:'Type 0'};
const cap=s=>s.toLowerCase().replace(/(^|[\s,;(])([a-z])/g,(m,a,b)=>a+b.toUpperCase()).replace(/[;,]\s*$/,'');
function title(k){const h=WH[k];const a=isGen(h)?(h.area=='GEN'?'Nonresident general license':`Nonresident general license, Region ${h.area}`):`Hunt area ${h.area} · ${TN[h.type]||'Type '+h.type}`;
 return `${h.cls=='reduced'?'<b class="sx">Reduced price</b> · ':''}${esc(a)} · ${esc(cap(h.desc))}`}
const ptsWord=()=>usesPts()?`${S.pts} point${S.pts==1?'':'s'}`:'no points used';
function sxFace(){if(!S.sx)return '';const w=window.RWLong&&RWLong.sexWords?RWLong.sexWords(S.sp):null;if(w&&S.sx==='M')return w.maleOne;if(w&&S.sx==='F')return w.femaleOne;return (SXN[S.sx]||'').toLowerCase()}
const who=()=>`${spLabel()} · ${S.res=='res'?'Wyoming resident':'Out of state'+(HAS_SPECIAL.has(S.sp)?(S.dr=='nrs'?' · special draw':' · regular draw'):'')} · ${ptsWord()}${sxFace()?' · '+sxFace():''}`;
function bandSeason(){return {y:M.year,kind:'estimate'}}
function verdictLine(v){if(v==null)return '';const s=bandSeason();return window.RWSeason?RWSeason.label(s.y,s.kind,VERD(v)):VERD(v)}
function oddsHTML(v){if(!FP)return `<div class="fo lk"><span class="fpn">Verdict band, not an exact percentage</span></div>`;return `<div class="fo"><b>${pct(v)}</b> <span>draw odds with ${ptsWord()}</span></div>`}
const SRCN={pp_nr:'Nonresident preference point',rand_nr:'Nonresident random',pp_nrs:'Nonresident special preference point',rand_nrs:'Nonresident special random',res:'Resident',cc_res:'Resident reduced price',cc_nr:'Nonresident reduced price',pp_res:'Resident preference point',rand_res:'Resident random',f_res:'Resident female/calf',f_nr:'Nonresident female/calf'};
const rep=n=>n&&M.src[S.sp]&&M.src[S.sp][n]?`<a href="${esc(M.src[S.sp][n].url)}">WGFD 2026 ${SRCN[n]||n} report</a>`:'';
function sourceNames(h){
 const p=pool();const b=h.od[p];if(!b)return [];
 if(b.pts){if(p=='res')return ['pp_res','rand_res'];if(p=='nrs')return ['pp_nrs','rand_nrs'];return ['pp_nr','rand_nr']}
 if(h.cls=='reduced')return [p=='res'?'cc_res':'cc_nr'];
 if(h.sp=='bison'&&h.sx=='F')return [p=='res'?'f_res':'f_nr'];
 if(p=='res')return ['res'];
 return ['rand_nr'];
}
function sourceHTML(h){const links=sourceNames(h).map(rep).filter(Boolean);return links.length?links.join(' · '):`<a href="${esc(M.page)}">WGFD 2026 draw results and odds</a>`}
const EST=' The random part is our estimate, not a percentage WGFD prints: licenses in the random report divided by 1st-choice applicants, capped at 100%. A party that draws can slightly oversubscribe the quota, and 2nd and 3rd choices only receive licenses the 1st choice does not fill.';
function how(h,b){const pp=b&&b.pts;
 if(pp)return `WGFD prints the 1st-choice preference-point odds at each point level. If you miss that pool, you go into the random pool, where points do not count. The verdict uses the printed point-pool odds, then adds the random estimate only for the share the point pool does not draw. One point above the highest total in the 2026 report is treated as a draw when that top group still had licenses left. That extra point is an estimate.`+EST;
 if(S.res=='res'&&!PTSP.has(S.sp)&&!['goat','bison'].includes(S.sp))return 'Wyoming residents draw elk, deer and pronghorn at random. Points are not used.'+EST;
 if(h.cls=='reduced')return 'Reduced-price cow/calf and doe/fawn licenses are drawn at random. Points are not used.'+EST;
 return 'This draw is random. Points are not used.'+EST}
function wyBand(k){const h=WH[k];return RWLand.band('wy',RWLand.wyKey(h.sp,h.area))}
function wyExtra(k,v){if(!paid())return '';const h=WH[k],b=wyBand(k),place=/^\d+$/.test(String(h.area))?`${SP[h.sp]} Hunt Area ${+h.area}`:'';
 return RWLand.extra({band:b,land:b,voice:'forecast',odds:RWLand.oddsKind(v),place,href:place?RWLand.pkgHref('../','wy',String(h.area),h.sp):''})}
function focusBar(){return `<div class="sbar"><span class="lbl">What matters most to you?</span><div class="seg"><button type="button" data-focus="" class="${S.focus?'':'on'}">Draw odds</button><button type="button" data-focus="land" class="${S.focus=='land'?'on':''}">Public land</button></div></div>`}
function card(x,i){return `<li><button class="fh" data-k="${esc(x.k)}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v)}</span><span class="fd">${esc(dateLine(WH[x.k]))}</span><span class="fd">WGFD 2026 draw · 1st choice · estimate where noted</span>${oddsHTML(x.v)}${RWHy(x.k,pool(),usesPts()?S.pts:'')}</button></li>`}
function cardFull(x,i){const bits=RWLand.splitNext(wyExtra(x.k,x.v));return `<li><button class="fh" data-k="${esc(x.k)}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v)}</span><span class="fd">${esc(dateLine(WH[x.k]))}</span><span class="fd">WGFD 2026 draw · 1st choice · estimate where noted</span>${oddsHTML(x.v)}${RWHy(x.k,pool(),usesPts()?S.pts:'')}${window.RWTrophy?RWTrophy.chip(x.k):''}${bits.info}</button>${bits.next}</li>`}
function wyName(k){const h=WH[k];return isGen(h)?(h.area=='GEN'?'Nonresident general license':`Nonresident general license, Region ${h.area}`):`Hunt area ${h.area}`}
function wyOpts(member){const pts=usesPts()?S.pts:null;return {points:pts,rule:window.RWLong?RWLong.rules.wy:'',member:!!member,next:pts!=null&&window.RWLong?RWLong.nextFromHistory(WK.filter(ok),pool(),S.pts,wyName):null}}
function wyCandidates(){return WK.filter(k=>ok(k))}
function wySpec(){const pointsOn=usesPts();return {pointsOn,closest:pointsOn&&window.RWLong?RWLong.closestPoints(wyCandidates(),(k,p)=>bandAtPts(k,p)>0,MAXP()):null,points:S.pts,seasonOn:!!S.sea,altSex:window.RWLong?RWLong.altSex(S.sp,S.sx,sxAvail()):''}}
function lsHead(rows,member,choiceN){if(window.RWLong)return RWLong.head(rows,RWLong.withZero(wyOpts(member),choiceN,wySpec()));const n=rows.length;return n?`<h2 id="lt">${n} hunt${n==1?'':'s'} you can draw</h2>`:''}
function lsOrder(rows){if(!(window.RWLong&&RWLong.allLong(rows)))return rows;if(S.ord==='hard'||S.ord==='easy'||S.focus==='land')return rows;return RWLong.bestFirst(rows)}
function showList(sc){const o=$('out');$('detail').hidden=true;o.hidden=false;if(LM&&S.tab!='map'){LM.remove();LM=null}if(DM){DM.remove();DM=null}const all=lsOrder(ranked()),nb=below();
 const redNote=pool()=='nrs'&&S.red?'<p class="note">Reduced-price cow/calf and doe/fawn licenses are a separate random draw. They are not in the special draw, so they are left off this list. Choose Regular to see them.</p>':'';
 const note=`<p class="note">Point-pool odds are WGFD's printed 2026 1st-choice figures. Random odds, and any verdict that mixes the two, are estimates. Odds above 0 and under 5% are long shots. Hunts with a zero estimate aren't shown${nb?` (${nb} more hunt${nb==1?'':'s'} at zero with these choices)`:''}. Not a guarantee. Check the current WGFD regulations before you apply.</p>`+(paid()?`<p class="note">${RWLand.pageNote('wy')}</p>`:'');
 if(!paid()){if(LM){LM.remove();LM=null}
  if(window.RWLong&&RWLong.allLong(all)){
    const best=RWLong.bestFirst(all);
    o.innerHTML=RWLong.banner(wyOpts(false))+`<h2 id="lt">Long shots you could still draw</h2><p class="dq">${who()}. Words only on the free page.</p>`+RWGate.unlock('../pricing.html')+`<ol class="fl">`+best.map(card).join('')+`</ol>`+note;
    o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));if(sc)RWGate.scrollResult(document.getElementById('nomatch')||o);return}
  const samples=RWGate.takePerUnit(all.filter(x=>isSample(x.k)),x=>WH[x.k]&&WH[x.k].area);
  o.innerHTML=(!all.length&&window.RWLong?RWLong.miss(RWLong.withZero({},0,wySpec())):'')+RWGate.freeShell({count:all.length,species:SP[S.sp].toLowerCase(),who:who()+'.',pricing:'../pricing.html',sampleNote:'<b>Sample.</b> Hunt areas 100 and 102 only, up to 3 hunts from each. This is not your whole list.',samplesHtml:samples.length?`<ol class="fl">`+samples.map(card).join('')+'</ol>':''});
  o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));if(sc)RWGate.scrollResult(document.getElementById('nomatch')||o);return}
 const r=lsOrder(orderRows(all));
 const base=lsOrder(window.RWTrophy?RWTrophy.refine(r):r);
 const list=window.RWLong?RWLong.applyVd(base,S.vd):base;
 const vbar=window.RWLong?RWLong.vBar(base,S.vd):'';
 const ban=window.RWGate?RWGate.banner():'';
 const tabs=`<div class="tabs" role="tablist"><button role="tab" class="tb${S.tab=='list'?' on':''}" aria-selected="${S.tab=='list'}" data-tab="list">List</button><button role="tab" class="tb${S.tab=='map'?' on':''}" aria-selected="${S.tab=='map'}" data-tab="map">Map</button></div>`;
 const tNote=window.RWTrophy?RWTrophy.sortNote():'';
 const lead=tNote||(S.ord==='hard'?'Hardest to draw first.':S.ord==='easy'?'Easiest to draw first.':(S.focus=='land'?'Mostly public land first.':'Best odds first.'));
 if(S.tab=='map'){const mapLead=r.length?`${who()}. Colored hunt areas have at least one hunt you can draw. The color is the best odds in that area. Tap an area to see its hunts.`: `${who()}. ${window.RWLong?RWLong.mapEmpty('areas'):'No areas are colored because no hunts match your choices.'}`;o.innerHTML=ban+lsHead(r,true,r.length)+`${tabs}<p class="dq">${mapLead}</p>`+fpBox()+mapKey()+`<div id="map" class="gmap" aria-label="Map of Wyoming hunt areas"></div><div id="mpanel" class="mp" hidden aria-live="polite"></div>`+mapCred()+`<p class="note">A general or region license has no single hunt area in this layer, so it is left off the map. A numbered area that is missing from the layer is left off too.</p>`+note+fpLine();
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(S.tab==b.dataset.tab)return;S.tab=b.dataset.tab;S.ol=null;showList();o.scrollIntoView({behavior:'smooth'})});drawMap(r);if(sc)RWGate.scrollResult(document.getElementById('nomatch')||o);return}
 o.innerHTML=ban+lsHead(list,true,all.length)+seaBar()+vbar+`${tabs}${focusBar()}${RWDraw.bar(S.ord,usesPts())}${window.RWTrophy?RWTrophy.bar(S.sp):''}<p class="dq">${who()}. ${lead} Tap a hunt for the method and the WGFD report.</p>`+fpBox()+redNote+
  `<ol class="fl">`+list.slice(0,S.n).map(cardFull).join('')+`</ol>`+(list.length>S.n?`<button class="btn o big2" id="more">Show ${Math.min(25,list.length-S.n)} more (${list.length-S.n} left)</button>`:'')+
  (list.length||!all.length?'':(window.RWTrophy?RWTrophy.emptyNote(r.length,list.length):'')||(window.RWLong?RWLong.empty(wyOpts(true)):'<p class="dq">No hunts you can draw with these choices.</p>'))+note+fpLine();
 o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(S.tab==b.dataset.tab)return;S.tab=b.dataset.tab;S.ol=null;showList()});
 RWDraw.wire(o,v=>{S.ord=v;S.n=25;showList()});
 if(window.RWTrophy)RWTrophy.wire(o,()=>{S.n=25;showList()});
 o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));if($('more'))$('more').onclick=()=>{S.n+=25;showList()};
 o.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{S.focus=b.dataset.focus;S.n=25;showList()});
 if(window.RWLong)RWLong.wireVd(o,v=>{S.vd=v;S.n=25;showList()});
 o.querySelectorAll('[data-sea]').forEach(b=>b.onclick=()=>{S.sea=b.dataset.sea;S.vd='';S.n=25;showList()});
 if(sc)RWGate.scrollResult(document.getElementById('nomatch')||o)}
function ladder(b){const mx=Math.min(b.o.length-1,Math.max(S.pts+3,b.o.findIndex(z=>z>=.995)+1||b.o.length-1));
 return `<p class="lh">Estimated chance by points (2026, 1st choice)</p><table class="dt"><tr><th>Points</th><th>Estimate</th></tr>`+[...Array(mx+1).keys()].map(n=>`<tr class="${n==S.pts?'on':''}"><td>${n}</td><td>${pct(b.o[n])}</td></tr>`).join('')+'</table><p class="dq">Printed point-pool odds mixed with the random estimate. Not a WGFD-printed total.</p>'}
function numbers(h){const raw=h.raw&&h.raw[pool()];if(!raw)return '';let t='';
 if(raw.pp){t+=`<h3>Where the tags went (2026)</h3><table class="dt"><tr><th>Points</th><th>Applied</th><th>Drew</th><th>How</th></tr>`+raw.pp.lv.map(l=>`<tr><td>${l.le?'At most ':l.lt?'Under ':''}${l.pts}</td><td>${l.apps.toLocaleString()}</td><td>Not printed</td><td>Points</td></tr>`).join('')+(raw.rand?`<tr><td>Random</td><td>${raw.rand.first.toLocaleString()}</td><td>Not printed</td><td>Random</td></tr>`:'')+`</table><p class="dq">WGFD prints how many people applied in the point pool. It does not print how many drew at each point level. Hunters who miss the point pool go into the random pool.</p><p class="dq">These point-pool odds are printed by WGFD. A "Under N" row is a party average between whole numbers for elk, deer and pronghorn. Moose and bighorn sheep do not allow parties, so "Under N" there means everyone under that point total. Source: ${rep(raw.ppsrc)}.</p>`}
 if(raw.rand){t+=`<p class="lh">${raw.pp?'Random pool':'Random draw'}: ${raw.rand.quota} licenses, ${raw.rand.first.toLocaleString()} 1st-choice applicants</p><p class="dq">Random odds are our estimate, about ${pct(raw.R)} (licenses ÷ 1st-choice applicants, capped at 100%). WGFD prints the counts, not this percentage. Source: ${rep(raw.rsrc)}.</p>`}
 return t}
async function showDetail(k,sc){if(!paid()&&!isSample(k)){showList(sc);return}const h=WH[k],v=band(k),o=$('detail'),b=h.od[pool()];if(v==null||!b)return;if(LM){LM.remove();LM=null}if(DM){DM.remove();DM=null}$('out').hidden=true;o.hidden=false;
 const aid=areaId(h.area);let where='';
 if(aid){try{await ensureMap();if(GJ.features.some(f=>String(f.properties.u)===aid))where=`<h3>Where this hunt is</h3><p class="dq">Hunt area ${esc(h.area)}, highlighted on the hunt area map.</p><div id="dmap" class="gmap dm" data-area="${aid}" aria-label="Map of this hunt area"></div>${mapCred()}<p><button class="btn o" id="vsm">View on statewide map</button></p>`}catch(e){where=''}}
 const bk=S.tab=='map'?'← Back to the map':'← Back to the list';
 o.innerHTML=`<button class="btn big2" id="back">${bk}</button><h2>${title(k)}</h2><p class="dq">${who()}</p>`+
 `<div class="fv">${vdot(v)}${verdictLine(v)}</div>${RWHy(k,pool(),usesPts()?S.pts:'')}`+(FP?`<p class="fo"><b>${pct(v)}</b> <span>estimated 1st-choice chance with ${ptsWord()}</span></p>`:'')+(window.RWTrophy?RWTrophy.block(k):'')+RWQuota.html('wy',k,FP)+wyExtra(k,v)+
 `<p class="how">${how(h,b)}</p><p class="dq">${esc(dateLine(h))}</p>`+(FP?(b.pts?ladder(b):'')+numbers(h):(paid()?(window.RWTags?RWTags.missing('The Wyoming file on this page has a band, not how many people applied or drew at each point level.'):''):(window.RWTags?RWTags.locked('../pricing.html'):fpBox())))+where+
 (S.res=='nr'?`<p class="note"><b>Nonresidents:</b> if any part of this hunt area is designated wilderness, WGFD says Wyoming law requires a licensed guide or a resident companion with the free non-commercial guide license to hunt big or trophy game there (W.S. 23-2-401). Check the hunt area map before you apply.</p>`:'')+
 `<p class="note">WGFD's printed description: "${esc(h.desc)}". Their reports cut long descriptions short; season dates, weapons and limitations are in the WGFD regulations for this hunt area. Sources: ${sourceHTML(h)}.</p>`;
 $('back').onclick=()=>showList(1);if($('vsm'))$('vsm').onclick=()=>{S.tab='map';S.ol=aid;showList(1)};if(where)drawDetailMap(k);if(sc)RWGate.scrollResult(document.getElementById('nomatch')||o)}
const MAPS={
 elk:{file:'elk.json',year:'2025',pdf:'https://wgfd.wyo.gov/media/33717/download?inline',label:'WGFD elk hunt area map'},
 deer:{file:'deer.json',year:'2026',pdf:'https://wgfd.wyo.gov/media/33716/download?inline',label:'WGFD deer hunt area map'},
 pronghorn:{file:'pronghorn.json',year:'2025',pdf:'https://wgfd.wyo.gov/media/33715/download?inline',label:'WGFD antelope hunt area map'},
 moose:{file:'moose.json',year:'2023',pdf:'https://wgfd.wyo.gov/media/33718/download?inline',label:'WGFD moose hunt area map'},
 sheep:{file:'sheep.json',year:'2023',pdf:'https://wgfd.wyo.gov/media/33719/download?inline',label:'WGFD bighorn sheep hunt area map'},
 goat:{file:'goat.json',year:'2021',pdf:'https://wgfd.wyo.gov/media/33720/download?inline',label:'WGFD mountain goat hunt area map'},
 bison:{file:'bison.json',year:'2016',pdf:'https://wgfd.wyo.gov/media/33721/download?inline',label:'WGFD wild bison hunt area map'}
};
const MC={yes:'#263E2C',likely:'#6F7F4F',maybe:'#C4B28C',long:'#D2501F',none:'#E8E0D2',line:'#1E1E1C',sel:'#E8E0D2',bg:'#2A2D26'};
const bucket=v=>v>=.995?'yes':v>=.75?'likely':v>=.25?'maybe':v>0?'long':'none';
const areaId=a=>/^\d+$/.test(String(a))?String(parseInt(a,10)):null;
function mapCred(){const m=MAPS[S.sp];return `<p class="mapcred"><b>Hunt area boundaries: Wyoming Game and Fish Department.</b> Lines are simplified. WGFD describes this layer as ${m.year} boundaries. <a href="${m.pdf}">${m.label}</a>. The written boundary in the regulations is the one that counts.</p>`}
function mapKey(){const items=[['yes','Yes','sure to draw',MC.yes],['likely','Likely','',MC.likely],['maybe','Maybe','',MC.maybe],['long','Long shot','',MC.long],['none','No hunt you can draw','(zero odds, or not in this list)',MC.none]];
 return `<div class="mkey" id="mkey" role="group" aria-label="Map key"><p class="mkh">Map key: the color is your best odds in that hunt area</p><ul>`+items.map(([b,w,d,c])=>`<li data-b="${b}"><i class="sw" style="background:${c}" aria-hidden="true"></i><span class="mkt"><b>${w}</b>${d?` <span class="mkd">${d}</span>`:''}<span class="mkn"></span></span></li>`).join('')+'</ul></div>'}
function fillKey(cnt){document.querySelectorAll('#mkey li[data-b]').forEach(li=>{const n=cnt[li.dataset.b]||0,s=li.querySelector('.mkn');li.classList.toggle('zero',!n);s.textContent=n?` · ${n} area${n==1?'':'s'}`:' · none'})}
let LM=null,DM=null,GJ=null;const GJS={};
const loadJS=src=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
async function ensureMap(){if(!window.L){const c=document.createElement('link');c.rel='stylesheet';c.href='../find/vendor/leaflet.css';document.head.appendChild(c);await loadJS('../find/vendor/leaflet.js')}
 if(!window.topojson)await loadJS('../find/vendor/topojson-client.min.js');const f=MAPS[S.sp].file;if(!GJS[f]){const t=await(await fetch(f)).json();GJS[f]=topojson.feature(t,t.objects.area)}GJ=GJS[f]}
function byArea(r){const m={};r.forEach(x=>{const a=areaId(WH[x.k].area);if(!a)return;(m[a]=m[a]||[]).push(x)});return m}
function halo(map,ls){const g=L.layerGroup().addTo(map);ls.forEach(l=>{g.addLayer(L.geoJSON(l.feature,{interactive:false,style:{fill:false,color:MC.line,weight:7}}));g.addLayer(L.geoJSON(l.feature,{interactive:false,style:{fill:false,color:MC.sel,weight:3}}))});return g}
let SEL=null;
function pickArea(a,h,l){if(SEL)SEL.remove();SEL=halo(LM,[l]);const pn=$('mpanel');pn.hidden=false;pn.innerHTML=`<div class="mp"><p class="mpt">Hunt area ${a} · best odds: ${vdot(h[0].v)}<b>${VERD(h[0].v)}</b></p><p class="mps">${h.length} hunt${h.length==1?'':'s'} you can draw here</p><ul>`+h.map(x=>`<li><button class="mh" data-k="${esc(x.k)}">${vdot(x.v)}<b>${title(x.k)}</b></button></li>`).join('')+'</ul></div>';
 pn.querySelectorAll('.mh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1))}
async function drawMap(r){SEL=null;const el=$('map');if(!el)return;try{await ensureMap()}catch(e){el.innerHTML='<p class="dq">The map could not load. Use the List tab.</p>';return}
 if(!el.isConnected)return;if(LM){LM.remove();LM=null}
 LM=L.map(el,{zoomSnap:.25,minZoom:5,maxZoom:11,scrollWheelZoom:false,tap:true});
 LM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Hunt areas: Wyoming Game and Fish Department');
 const bu=byArea(r),cnt={};
 const ly=L.geoJSON(GJ,{style:f=>{const a=String(f.properties.u),h=bu[a];return{color:MC.sel,opacity:.45,weight:.7,fillColor:h?vcol(h[0].v):MC.none,fillOpacity:h?1:.9}},
  onEachFeature:(f,l)=>{const a=String(f.properties.u),h=bu[a];if(!h){l.options.interactive=false;return}
   l.bindTooltip('Area '+a,{sticky:true,direction:'top'});l.on('click',()=>pickArea(a,h,l))}}).addTo(LM);
 const seen=new Set();GJ.features.forEach(f=>{const a=String(f.properties.u);if(seen.has(a))return;seen.add(a);const h=bu[a];const b=h?bucket(h[0].v):'none';cnt[b]=(cnt[b]||0)+1});fillKey(cnt);
 LM.fitBounds(ly.getBounds(),{padding:[4,4]});
 if(S.ol){const g=[];ly.eachLayer(l=>{if(String(l.feature.properties.u)===String(S.ol))g.push(l)});if(g.length){halo(LM,g);LM.fitBounds(L.featureGroup(g).getBounds().pad(.6),{maxZoom:8});if(bu[String(S.ol)])pickArea(String(S.ol),bu[String(S.ol)],g[0])}}}
async function drawDetailMap(k){const el=$('dmap');if(!el)return;try{await ensureMap()}catch(e){return}if(!el.isConnected)return;if(DM){DM.remove();DM=null}
 const id=String(el.dataset.area);DM=L.map(el,{zoomSnap:.25,minZoom:5,maxZoom:11,scrollWheelZoom:false,dragging:!L.Browser.mobile,tap:false});
 DM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Hunt areas: Wyoming Game and Fish Department');
 const on=[];L.geoJSON(GJ,{interactive:false,style:f=>String(f.properties.u)===id?{color:MC.sel,weight:2.5,fillColor:vcol(band(k)),fillOpacity:1}:{color:MC.sel,opacity:.3,weight:.5,fillColor:MC.none,fillOpacity:.35},
  onEachFeature:(f,l)=>{if(String(f.properties.u)===id)on.push(l)}}).addTo(DM);
 on.forEach(l=>l.bindTooltip(id,{permanent:true,direction:'center',className:'ulab'}));
 if(on.length)DM.fitBounds(L.featureGroup(on).getBounds(),{padding:[18,18],maxZoom:9})}
// Pronghorn: any-antelope licenses can take a buck, so Bucks and Doe or fawn both show, with any-antelope licenses under both.
function sxAvail(){const s=new Set();for(const k of WK){const h=WH[k];if(h.sp==S.sp&&h.sx&&dkOk(h))s.add(h.sx)}if(S.sp=='pronghorn'&&s.has('E')&&s.has('F'))s.add('M');return['M','F','E'].filter(x=>s.has(x))}
function paint(){document.querySelectorAll('[data-sp]').forEach(b=>b.classList.toggle('on',b.dataset.sp==S.sp&&(b.dataset.dk||'')===(S.sp==='deer'?S.dk:'')));
 document.querySelectorAll('[data-res]').forEach(b=>b.classList.toggle('on',b.dataset.res==S.res));
 document.querySelectorAll('[data-dr]').forEach(b=>b.classList.toggle('on',b.dataset.dr==S.dr));
 const av=sxAvail();if(window.RWLong&&RWLong.sexParam)S.sx=RWLong.sexParam(S.sx);if(S.sx&&!av.includes(S.sx))S.sx='';
 const pick=window.RWLong&&RWLong.sexButtons?RWLong.sexButtons(S.sp,S.sx,av):null;
 if(pick){S.sx=pick.sx;if($('sxbox'))$('sxbox').hidden=!pick.shown;$('sxseg').innerHTML=S.sp=='pronghorn'?pick.html.replace('>Does<','>Doe or fawn<'):pick.html;$('sxnote').textContent=pick.note;}
 else{$('sxseg').innerHTML=['',...av.filter(x=>x!=='E')].map(x=>`<button type="button" data-sx="${x}" class="${S.sx==x?'on':''}">${window.RWLong?RWLong.sexLabel(S.sp,x):SXN[x]}</button>`).join('');$('sxnote').textContent='';if($('sxbox'))$('sxbox').hidden=!(av.includes('M')&&av.includes('F'));}
 $('sxseg').querySelectorAll('[data-sx]').forEach(b=>b.onclick=()=>{S.sx=b.dataset.sx;S.vd='';paint()});
 $('drawbox').hidden=!(S.res=='nr'&&HAS_SPECIAL.has(S.sp));
 const up=usesPts();$('ptsbox').hidden=!up;if(!up)S.pts=0;S.pts=Math.min(S.pts,MAXP());$('pv').textContent=S.pts;
 const np=$('nopts');np.hidden=up;np.textContent=['goat','bison'].includes(S.sp)?`${SP[S.sp]} is a random draw for residents and for hunters from out of state, so points don't count.`:"Residents draw at random for this animal, so points don't count. Hunting from out of state? Tap Out of state to enter your points.";
 $('plbl').textContent=`${HAS_SPECIAL.has(S.sp)&&S.res=='nr'?'5':'4'}. How many ${SP[S.sp].toLowerCase()} preference points do you have?`;
 if(unitCtl){unitCtl.refresh();const el=$('unitq');if(el&&el.value!==S.unit)unitCtl.set(S.unit)}}
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{S.sp=b.dataset.sp;S.dk=b.dataset.dk||'';paint()});
document.querySelectorAll('[data-res]').forEach(b=>b.onclick=()=>{S.res=b.dataset.res;paint()});
document.querySelectorAll('[data-dr]').forEach(b=>b.onclick=()=>{S.dr=b.dataset.dr;paint()});
$('pm').onclick=()=>{S.pts=Math.max(0,S.pts-1);paint()};$('pp').onclick=()=>{S.pts=Math.min(MAXP(),S.pts+1);paint()};
$('redp').onchange=e=>S.red=e.target.checked?1:0;$('genl').onchange=e=>S.gen=e.target.checked?1:0;
$('go').onclick=()=>{S.n=25;showList(1)};
unitCtl=RWUnit.bind({input:$('unitq'),clear:$('unitclr'),list:$('unitlist'),submit:()=>$('go').click(),onChange:v=>{S.unit=v},getUnits(){const s=[];const seen=new Set();for(const k of WK){if(WH[k].sp!=S.sp)continue;const x=String(WH[k].area);if(seen.has(x))continue;seen.add(x);s.push(x)}return s}});
if(Q.get('sp')&&SP[Q.get('sp')])S.sp=Q.get('sp');if(S.sp==='deer')S.dk=Q.get('dk')==='w'?'w':'m';if(Q.get('res')=='nr')S.res='nr';if(Q.get('dr')=='nrs')S.dr='nrs';if(Q.get('pts'))S.pts=+Q.get('pts')||0;if(Q.get('sx'))S.sx=window.RWLong&&RWLong.sexParam?RWLong.sexParam(Q.get('sx')):(Q.get('sx')==='E'?'':Q.get('sx'));if(Q.get('sea'))S.sea=Q.get('sea');if(Q.get('unit'))S.unit=Q.get('unit');
if(Q.get('ord')==='hard'||Q.get('ord')==='easy')S.ord=Q.get('ord');if(Q.get('tab')==='map')S.tab='map';
paint();if(Q.get('go'))showList();if(Q.get('k')&&WH[Q.get('k')])showDetail(Q.get('k'));
window.RWFindRefresh=function(){const det=$('detail'),out=$('out');if(det&&!det.hidden)return;if(out&&!out.hidden)showList()};
window.__WY={S, FP, odds:band, usesPts, pool};
window.__DRAW={pointsMatter:usesPts,contexts(){const out=[];for(const sp of Object.keys(SP))for(const res of ['res','nr']){const drs=res==='nr'&&HAS_SPECIAL.has(sp)?['nr','nrs']:['nr'];for(const dr of drs)out.push({id:sp+' '+res+' '+dr,apply(){Object.assign(S,{sp,res,dr,sx:'',unit:'',red:1,gen:1,focus:'',ord:''})}})}return out},maxFor(){return usesPts()?MAXP():0},setPts(p){S.pts=p},list(){return ranked()},ordered(dir){const prev=S.ord;S.ord=dir;try{return orderRows(ranked())}finally{S.ord=prev}},measure:rowMeasure,tie};
})();
