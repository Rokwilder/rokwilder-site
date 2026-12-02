// Find Your Hunt: Idaho controlled hunts.
// Bands are the 2026 historical first-choice result for one residency, from IDFG's drawing-odds table.
// They are not a prediction and not a preference-point ladder.
// The public file has no raw counts. Exact percents render only when a Full Pass file adds raw.res and raw.nr,
// each {apps, drawn, rate}, and window.RW_FP is set by that file. rate is drawn divided by apps, from 0 to 1.
(function(){
const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
const M=ID_META;
let S={sp:'elk',res:'res',draw:1,sx:'',sea:'',unit:'',youth:1,n:25,focus:'',ord:'',tab:'list'};
let unitCtl=null;
const ORDER=['elk','deer','pronghorn','moose','sheep-rm','sheep-ca','goat','bear','turkey'];
const SXN={'':'Any',M:'Antlered',F:'Antlerless',E:'Either sex'};
const VERD=v=>v===1?'ALL DREW':v>=.75?'MOST DREW':v>=.25?'SOME DREW':v>=.05?'FEW DREW':v>0?'LONG SHOT':v===0?'NONE DREW':'NO RESULT';
const vcolList=[[.995,'#263E2C'],[.75,'#6F7F4F'],[.25,'#C4B28C'],[.05,'#D2501F']];
const vcol=v=>v>0&&v<.05?'#D2501F':(vcolList.find(c=>v>=c[0])||[0,'#E8E0D2'])[1];
const vdot=v=>`<i class="vdot" style="background:${vcol(v)}"></i>`;
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MONTHS=['Jan.','Feb.','Mar.','Apr.','May','June','July','Aug.','Sept.','Oct.','Nov.','Dec.'];
function fmtDate(s){const p=String(s).split('/');if(p.length!==3)return esc(s);const m=+p[0],d=+p[1],y=p[2].length===2?2000+ +p[2]:+p[2];
 if(!m||m>12||!d||!y)return esc(s);return `${MONTHS[m-1]} ${d}, ${y}`}
const spName=sp=>M.species[sp]?M.species[sp].name:sp;
const drawName=()=>S.draw===2?'second drawing':'first drawing';
const resName=()=>S.res==='res'?'Idaho resident':'Out of state';
const who=()=>`${spName(S.sp)} · ${resName()} · 2026 ${drawName()} · first choice${S.sx?' · '+SXN[S.sx].toLowerCase():''}${S.youth?'':' · youth-only hunts hidden'}`;
const oddsURL=h=>`${M.oddsPage}?biggame=${M.species[h.sp].biggame}&yr=${M.year}&draw=${h.draw}`;
const rows=()=>Object.entries(IH).filter(([,h])=>h.sp===S.sp&&h.draw===S.draw);
function idBucket(method){const m=method||'';if(/archery/i.test(m)&&/muzzle/i.test(m))return 'both';if(/archery/i.test(m))return 'archery';if(/muzzle/i.test(m))return 'muzzle';if(/any weapon|short-range/i.test(m))return 'rifle';return ''}
function idDateLine(h){if(!h.seg||!h.seg.length)return 'Dates: see IDFG regulations';return '2026 dates: '+h.seg.map(g=>`${g.m} ${g.o} to ${g.c}`).join('. ')}
function idSeaBar(){const items=[['','All'],['archery','Archery'],['muzzle','Muzzleloader'],['rifle','Rifle']];
 return `<div class="vbar" role="group" aria-label="Season">${items.map(([k,w])=>`<button type="button" class="vb${S.sea===k?' on':''}" data-idsea="${k}">${w}</button>`).join('')}</div><p class="dq">2026 dates from the IDFG Hunt Planner for this hunt number.</p>`}
function split(){const show=[],under=[],none=[],unlabeled=[];
 for(const [k,h] of rows()){
  if(S.sx&&!(h.sex===S.sx||((h.sex==='E'||!h.sex)&&S.sx!=='E')))continue
  if(S.sea&&!(h.seg||[]).some(g=>idBucket(g.m)===S.sea))continue
  if(!S.youth&&h.youth)continue;
  if(!RWUnit.hit([h.area,h.n],S.unit))continue;
  const v=S.res==='res'?h.res:h.nr;
  if(v==null)none.push(k);
  else if(v>0)show.push({k,v});
  else under.push(k);
 }
 function idTie(a,b){const area=RWUnit.sortNum([IH[a.k].area])-RWUnit.sortNum([IH[b.k].area]);if(area)return area;const oa=String((IH[a.k].seg[0]||{}).o||''),ob=String((IH[b.k].seg[0]||{}).o||'');if(oa!==ob)return oa<ob?-1:1;return IH[a.k].n.localeCompare(IH[b.k].n,undefined,{numeric:true})}
 show.splice(0,show.length,...RWDraw.byDraw(show,row=>RWDraw.spanBand(row.k,S.res,null),row=>row.v,idTie));
 return {show,under,none,unlabeled}}
function title(k){const h=IH[k];const bits=[`Hunt ${esc(h.n)}`,`Area ${esc(h.area)}`];
 if(h.sex)bits.push(SXN[h.sex]);
 if(h.game&&h.game!==spName(h.sp))bits.push(esc(h.game));
 if(h.extra)bits.push('extra tag');
 if(h.youth)bits.push('youth only');
 if(h.methods.length)bits.push(esc(h.methods.join(', ')));
 return bits.join(' · ')}
function segHTML(h){if(!h.seg.length)return `<p class="note">The Hunt Planner hunt list had no 2026 open date for this hunt number on ${esc(M.retrieved)}. Weapon, sex and season dates are left off rather than copied from another year.</p>`;
 return `<ul class="ck">`+h.seg.map(g=>`<li><b>${esc(g.s)}</b> · ${esc(g.m)} · ${fmtDate(g.o)} – ${fmtDate(g.c)}</li>`).join('')+'</ul><p class="dq">Season lines are the 2026 rows in the Hunt Planner for this hunt number. A hunt number can change next year.</p>'}
function wordNote(v){if(v===1)return 'Every first-choice person of this residency in that drawing was drawn.';
 if(v>=.75)return 'At least three out of four first-choice people of this residency were drawn. Not every person was drawn.';
 if(v>=.25)return 'At least one out of four first-choice people of this residency were drawn.';
 if(v>=.05)return 'At least one out of twenty first-choice people of this residency were drawn.';
 if(v>0)return 'Somebody was drawn, and the share was under one in twenty. This hunt is a long shot.';
 if(v===0)return 'People of this residency put the hunt first, and none of them were drawn.';
 return 'IDFG recorded nobody of this residency putting the hunt first, so there is no result to show.'}
const FP=window.RW_FP===true && typeof IH==='object' && Object.values(IH).some(h=>h&&h.raw&&(h.raw.res||h.raw.nr));
const pct=v=>{const r=Math.round(v*100);return v>0&&r===0?'under 1%':v<1&&r===100?'over 99%':r+'%'};
function sideRaw(h){const raw=h&&h.raw;if(!raw)return null;return S.res==='res'?raw.res:raw.nr}
function exactRate(raw){if(!raw||typeof raw.rate!=='number'||!(raw.rate>=0)||raw.rate>1)return null;return raw.rate}
function oddsHTML(h){
 if(!FP)return `<span class="fo"><span class="fpn">Historical band, not an exact percentage and not your future chance</span></span>`;
 const raw=sideRaw(h),rate=exactRate(raw);
 if(rate==null)return `<span class="fo"><span class="fpn">No exact 2026 count for this residency</span></span>`;
 const n=(typeof raw.drawn==='number'&&typeof raw.apps==='number'&&raw.apps>0)?`, ${raw.drawn.toLocaleString()} drawn of ${raw.apps.toLocaleString()}`:'';
 return `<div class="fo"><b>${pct(rate)}</b> <span>2026 first-choice result${n}</span></div>`}
function idTags(h){
  if(!window.RWTags)return '';
  if(!paid())return RWTags.locked('../pricing.html');
  const raw=FP?sideRaw(h):null;
  if(!raw||typeof raw.apps!=='number')return RWTags.missing('The Idaho file on this page has a result band. It does not list how many people applied or drew. Idaho does not use preference points.');
  return RWTags.show({paid:true,year:2026,rows:[{points:'No points',applied:raw.apps,drew:typeof raw.drawn==='number'?raw.drawn:null,how:'Random draw'}],sentence:'Idaho draws controlled-hunt tags at random. There is no point level.'});
}
function countsHTML(h){
 if(!FP||!h.raw)return '';
 const rows=['res','nr'].filter(k=>exactRate(h.raw[k])!=null);
 if(!rows.length)return '';
 const label={res:'Idaho resident',nr:'Out of state'};
 const cur=S.res==='res'?'res':'nr';
 return `<p class="lh">2026 first-choice counts</p><table class="dt"><tr><th>Residency</th><th>Drawn</th><th>Applied</th><th>Result</th></tr>`+
  rows.map(k=>{const raw=h.raw[k];const drawn=typeof raw.drawn==='number'?raw.drawn.toLocaleString():'';const apps=typeof raw.apps==='number'?raw.apps.toLocaleString():'';return `<tr class="${k===cur?'on':''}"><td>${label[k]}</td><td>${drawn}</td><td>${apps}</td><td>${pct(raw.rate)}</td></tr>`}).join('')+
  `</table><p class="dq">The percent is first-choice people drawn divided by first-choice applicants of that residency in the 2026 drawing. It is a past result, not a forecast.</p>`}
const paid=()=>window.RWGate?RWGate.paid():FP;
const fpBox=()=>(FP||paid()||window.RW_FP===true)?'':`<aside class="fpbox rw-fp-cta" aria-label="What the Full Pass adds"><p class="fpt">What the Full Pass adds on top of this list</p><ul><li>Exact draw odds, where we have published them, for every state on the site</li><li>A multi-year look where we have the years</li></ul><p class="fpp">This Idaho page is a 2026 historical result band, not an exact percentage and not a forecast. Exact percentages are not in the public file. Full Pass: $29.99 a year. Founding Hunter: $19.99 a year for the first 200 members, locked as long as you keep renewing.<span class="rw-offer" data-pricing="../pricing.html" data-kind="aside"></span></p><p class="renew">Renews every year at the same price until you cancel. You can cancel anytime from your account.</p><p class="renew">Renews every year at $19.99. That price stays locked as long as you keep renewing. You can cancel anytime from your account.</p></aside>`;
const fpLine=()=>(FP||paid()||window.RW_FP===true)?'':`<p class="fpl rw-fp-cta">Exact Idaho odds are not on this free file. They come with the Full Pass where we have published them<span class="rw-offer" data-pricing="../pricing.html" data-kind="paren"></span></p>`;
const isSample=k=>{const a=IH[k]&&IH[k].area;return a==='31'||a==='37'};
function idBand(k){return RWLand.band('id',RWLand.idKey(IH[k].area))}
function idExtra(k,v){if(!paid())return '';const h=IH[k],key=RWLand.idKey(h.area),b=idBand(k);
 const cap=key&&window.RW_CAPS&&RW_CAPS.id?RW_CAPS.id[key]:null;
 const saleSp=h.sp==='elk'||h.sp==='deer'||h.sp==='pronghorn'?h.sp:'';
 return RWLand.extra({band:b,land:b,voice:'history',odds:RWLand.oddsKind(v),place:'Unit '+h.area,href:RWLand.pkgHref('../','id',String(h.area),saleSp),cap:Number.isInteger(cap)?cap:null})}
function focusBar(){return `<div class="sbar"><span class="lbl">What matters most to you?</span><div class="seg"><button type="button" data-focus="" class="${S.focus?'':'on'}">Draw result</button><button type="button" data-focus="land" class="${S.focus=='land'?'on':''}">Public land</button></div></div>`}
function tie(a,b){const d=RWUnit.sortNum([IH[a.k].area])-RWUnit.sortNum([IH[b.k].area]);if(d)return d;const oa=String((IH[a.k].seg[0]||{}).o||''),ob=String((IH[b.k].seg[0]||{}).o||'');if(oa!==ob)return oa<ob?-1:1;return IH[a.k].n.localeCompare(IH[b.k].n,undefined,{numeric:true})}
function idChance(k){const h=IH[k];if(FP){const r=exactRate(sideRaw(h));if(r!=null)return r}return S.res==='res'?h.res:h.nr}
function orderRows(list){if(S.ord==='hard'||S.ord==='easy')return RWDraw.order(list,S.ord,x=>RWDraw.measure(()=>idChance(x.k),0),tie);if(S.focus!='land')return list;return [...list].sort((a,b)=>RWLand.rank(idBand(b.k))-RWLand.rank(idBand(a.k))||b.v-a.v||IH[a.k].area.localeCompare(IH[b.k].area))}
function bandSeason(){return {y:M.year,kind:'result'}}
function verdictLine(v){if(v==null)return '';return window.RWSeason?RWSeason.label(bandSeason().y,bandSeason().kind,VERD(v)):VERD(v)}
function card(x,i){const h=IH[x.k];return `<li><button class="fh" data-k="${esc(x.k)}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v)}</span><span class="fd">${esc(idDateLine(h))}</span><span class="fd">${h.sex?SXN[h.sex]+' · ':''}2026 ${h.draw===2?'second':'first'} drawing · first-choice result · not a forecast</span>${oddsHTML(h)}${RWHy(x.k,S.res)}</button></li>`}
function cardFull(x,i){const h=IH[x.k];const bits=RWLand.splitNext(idExtra(x.k,x.v));return `<li><button class="fh" data-k="${esc(x.k)}"><span class="rk">${i+1}</span><span class="ft">${title(x.k)}</span><span class="fv">${vdot(x.v)}${verdictLine(x.v)}</span><span class="fd">${esc(idDateLine(h))}</span><span class="fd">${h.sex?SXN[h.sex]+' · ':''}2026 ${h.draw===2?'second':'first'} drawing · first-choice result · not a forecast</span>${oddsHTML(h)}${RWHy(x.k,S.res)}${window.RWTrophy?RWTrophy.chip(x.k):''}${bits.info}</button>${bits.next}</li>`}
function idOpts(){return {points:null,rule:window.RWLong?RWLong.rules.id:'',member:false,next:null}}
function idSpec(){return {pointsOn:false,closest:null,points:0,seasonOn:!!S.sea,altSex:window.RWLong?RWLong.altSex(S.sp,S.sx,sxAvail()):''}}
function lsHead(rows,choiceN){if(window.RWLong)return RWLong.head(rows,RWLong.withZero(idOpts(),choiceN,idSpec()));const n=rows.length;return n?`<h2 id="lt">${n} hunt${n===1?'':'s'} you can draw</h2>`:''}
function lsOrder(rows){if(!(window.RWLong&&RWLong.allLong(rows)))return rows;if(S.ord==='hard'||S.ord==='easy'||S.focus==='land')return rows;return RWLong.bestFirst(rows)}
function showList(sc){const o=$('out');$('detail').hidden=true;o.hidden=false;if(LM&&S.tab!=='map'){LM.remove();LM=null}if(DM){DM.remove();DM=null}const splitRows=split();const show=lsOrder(splitRows.show),under=splitRows.under,none=splitRows.none,unlabeled=splitRows.unlabeled;
 const emptySpecies=!rows().length;
 const note=emptySpecies?`<p class="note">IDFG's 2026 drawing-odds table returned no ${esc(drawName())} hunts for ${esc(spName(S.sp))}.</p>`:
  `<p class="note">Each band is the share of ${esc(resName().toLowerCase())} first-choice people who were drawn in IDFG's 2026 ${esc(drawName())}. It is a past result. It is not your chance in a later drawing, and it is not a second-choice result. Odds above 0 and under one in twenty are long shots. Hunts where nobody was drawn aren't shown${under.length?` (${under.length} more with these choices)`:''}.${none.length?` ${none.length} hunt${none.length===1?'':'s'} had nobody of this residency putting them first, so they have no result.`:''}${unlabeled.length?` ${unlabeled.length} hunt${unlabeled.length===1?' is':'s are'} hidden because the 2026 hunt list did not label sex.`:''} Not a guarantee.</p>`+(paid()?`<p class="note">${RWLand.pageNote('id')}</p>`:'');
 if(!paid()){
  if(window.RWLong&&RWLong.allLong(show)){
    const best=RWLong.bestFirst(show);
    o.innerHTML=RWLong.banner(idOpts())+`<h2 id="lt">Long shots you could still draw</h2><p class="dq">${esc(who())}. Words only on the free page.</p>`+RWGate.unlock('../pricing.html')+`<ol class="fl">`+best.map(card).join('')+`</ol>`+note;
    o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));if(sc)(document.getElementById('nomatch')||o).scrollIntoView({behavior:'smooth'});return}
  const samples=RWGate.takePerUnit(show.filter(x=>isSample(x.k)),x=>IH[x.k]&&IH[x.k].area);
  o.innerHTML=(!show.length&&window.RWLong?RWLong.miss(RWLong.withZero({},0,idSpec())):'')+RWGate.freeShell({count:show.length,species:spName(S.sp).toLowerCase(),who:esc(who())+'.',pricing:'../pricing.html',sampleNote:'<b>Sample.</b> Areas 31 and 37 only, up to 3 hunts from each. This is not your whole list. The count includes long shots above 0. It is a 2026 result, not a forecast.',samplesHtml:samples.length?`<ol class="fl">`+samples.map(card).join('')+'</ol>':''});
  o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));if(sc)(document.getElementById('nomatch')||o).scrollIntoView({behavior:'smooth'});return}
 const ban=window.RWGate?RWGate.banner():'';
 const ordered=orderRows(show);
 const base=lsOrder(window.RWTrophy?RWTrophy.refine(ordered):ordered);
 const list=window.RWLong?RWLong.applyVd(base,S.vd,'drew'):base;
 const vbar=window.RWLong?RWLong.vBar(base,S.vd,'drew'):'';
 const tNote=window.RWTrophy?RWTrophy.sortNote():'';
 const lead=tNote||(S.ord==='hard'?'Hardest to draw first.':S.ord==='easy'?'Easiest to draw first.':(S.focus=='land'?'Mostly public land first.':'Highest 2026 result first.'));
 const tabs=mapTabs();
 if(S.tab==='map'){
  const mapLead=show.length?`${esc(who())}. Colored areas have at least one hunt you can draw. The color is the best 2026 result in that area. Orange is a long shot when the share was above 0 and under one in twenty. Tap an area to see its hunts.`: `${esc(who())}. ${window.RWLong?RWLong.mapEmpty('areas'):'No areas are colored because no hunts match your choices.'}`;o.innerHTML=ban+lsHead(list,show.length)+tabs+`<p class="dq">${mapLead}</p>`+mapKey()+`<div id="map" class="gmap" aria-label="Map of Idaho controlled hunt areas"></div>`+mapCred()+note+fpLine();
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;if(S.tab==='list')S.n=25;showList()});
  drawMap(list);if(sc)(document.getElementById('nomatch')||o).scrollIntoView({behavior:'smooth'});return}
 o.innerHTML=ban+lsHead(list,show.length)+idSeaBar()+vbar+tabs+`${focusBar()}${RWDraw.bar(S.ord,false)}${window.RWTrophy?RWTrophy.bar(S.sp):''}<p class="dq">${esc(who())}. ${lead} Tap a hunt for the rule and the IDFG table.</p>`+fpBox()+
  `<ol class="fl">`+list.slice(0,S.n).map(cardFull).join('')+`</ol>`+(list.length>S.n?`<button class="btn o big2" id="more">Show ${Math.min(25,list.length-S.n)} more (${list.length-S.n} left)</button>`:'')+
  (list.length||emptySpecies||!show.length?'':(window.RWTrophy?RWTrophy.emptyNote(ordered.length,list.length):'')||(window.RWLong?RWLong.empty(idOpts()):`<p class="dq">No hunts you can draw with these choices.</p>`))+note+fpLine();
 o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));
 if(window.RWLong)RWLong.wireVd(o,v=>{S.vd=v;S.n=25;showList()});
 o.querySelectorAll('[data-idsea]').forEach(b=>b.onclick=()=>{S.sea=b.dataset.idsea;S.vd='';S.n=25;showList()});
 o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;if(S.tab==='list')S.n=25;showList()});
 RWDraw.wire(o,v=>{S.ord=v;S.n=25;showList()});
 if(window.RWTrophy)RWTrophy.wire(o,()=>{S.n=25;showList()});
 o.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{S.focus=b.dataset.focus;S.n=25;showList()});
 if($('more'))$('more').onclick=()=>{S.n+=25;showList()};
 if(sc)(document.getElementById('nomatch')||o).scrollIntoView({behavior:'smooth'})}
async function showDetail(k,sc){if(!paid()&&!isSample(k)){showList(sc);return}const h=IH[k];if(!h)return;S.sp=h.sp;S.draw=h.draw;paint();const v=S.res==='res'?h.res:h.nr;const o=$('detail');$('out').hidden=true;o.hidden=false;if(LM){LM.remove();LM=null}if(DM){DM.remove();DM=null}
 let ids=[];try{await ensureMap();ids=areaCodes(h.area)}catch(e){ids=[]}
 const where=ids.length?`<h3>Where this hunt is</h3><p class="dq">${esc(whereCopy(h,ids))}</p><div id="dmap" class="gmap dm" data-areas="${esc(ids.join(','))}" aria-label="Map of this controlled hunt area"></div>${mapCred()}`:`<h3>Where this hunt is</h3><p class="dq">${esc(whereCopy(h,ids))}</p>`;
 const bk=S.tab==='map'?'← Back to the map':'← Back to the list';
 o.innerHTML=`<button class="btn big2" id="back">${bk}</button><h2>${title(k)}</h2><p class="dq">${esc(who())}</p>`+
  `<div class="fv">${v==null?'':vdot(v)}${verdictLine(v)}</div>${RWHy(k,S.res)}${oddsHTML(h)}${window.RWTrophy?RWTrophy.block(k):''}<p class="how">${wordNote(v)} ${how()}</p>`+countsHTML(h)+idTags(h)+RWQuota.html('id',k,FP)+idExtra(k,v)+where+segHTML(h)+
  `<p class="note">Source: <a href="${esc(oddsURL(h))}">IDFG 2026 drawing odds</a> for this species and drawing, first-choice residency columns. Area: <a href="https://idfg.idaho.gov/ifwis/huntplanner/area.aspx?id=${encodeURIComponent(h.areaId)}">Hunt Planner area ${esc(h.areaId)}</a>. Retrieved ${esc(M.retrieved)}. Rules: <a href="${esc(M.rules)}">IDAPA 13.01.04, current chapter retrieved the same day</a>.</p>`;
 $('back').onclick=()=>showList(1);if($('dmap'))drawDetailMap(v);if(sc)(document.getElementById('nomatch')||o).scrollIntoView({behavior:'smooth'})}
function how(){return `Idaho does not use preference points for this draw. IDFG describes controlled-hunt tags as drawn at random, and IDAPA 13.01.04.330 calls it a hunt-choice drawing: if the first choice is not drawn, the application can go to another choice only when that hunt is not already full. A group is one application. Deer, elk and pronghorn groups are two to four people. Moose, bighorn sheep, mountain goat and black bear groups are two people. A group is not selected when fewer tags remain than the group has people. The band is the share of first-choice people who were drawn, not the chance a group will draw. Nonresident tags are capped. That cap is already inside the 2026 result. This page does not recompute it. The second drawing is a later application for leftover tags. It is not a second choice.`}
const MAPS={elk:'elk.json',deer:'deer.json',pronghorn:'pronghorn.json',moose:'moose.json','sheep-rm':'sheep-rm.json','sheep-ca':'sheep-ca.json',goat:'goat.json',bear:'bear.json',turkey:'turkey.json'};
const MC={all:'#263E2C',most:'#6F7F4F',some:'#C4B28C',few:'#D2501F',long:'#D2501F',none:'#E8E0D2',line:'#1E1E1C',sel:'#E8E0D2'};
let LM=null,DM=null,GJ=null;const GJS={};
const loadJS=src=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
function mapTabs(){return `<div class="tabs" role="tablist"><button type="button" class="tb${S.tab==='list'?' on':''}" data-tab="list">List</button><button type="button" class="tb${S.tab==='map'?' on':''}" data-tab="map">Map</button></div>`}
function mapCred(){const year=S.sp==='turkey'?'2026':'2025';return `<p class="mapcred"><b>Controlled hunt area boundaries: Idaho Department of Fish and Game.</b> Lines are simplified. IDFG marks these areas as ${year} in the current controlled hunt layer. <a href="https://www.arcgis.com/home/item.html?id=2384064cb26f451f92cada96ce6dd340">IDFG controlled hunt areas</a>. The written boundary in the regulations is the one that counts. An area with no polygon in this layer is left off the map.</p>`}
function mapKey(){
 const items=[['all','All drew',MC.all],['most','Most drew',MC.most],['some','Some drew',MC.some],['few','Few drew',MC.few],['long','Long shot',MC.long],['none','Nobody drew',MC.none]];
 return `<div class="mkey" id="mkey" role="group" aria-label="Map key"><p class="mkh">Map key: the color is the best 2026 result in that area</p><ul>`+items.map(([b,w,c])=>`<li data-b="${b}"><i class="sw" style="background:${c}" aria-hidden="true"></i><span class="mkt"><b>${w}</b><span class="mkn"></span></span></li>`).join('')+'</ul></div>';
}
function fillKey(cnt){document.querySelectorAll('#mkey li[data-b]').forEach(li=>{const n=cnt[li.dataset.b]||0,s=li.querySelector('.mkn');li.classList.toggle('zero',!n);s.textContent=n?` · ${n} area${n===1?'':'s'}`:' · none'})}
const bucket=v=>v>=1?'all':v>=.75?'most':v>=.25?'some':v>=.05?'few':v>0?'long':'none';
function polygonCodes(){return new Set((GJ&&GJ.features||[]).map(f=>String(f.properties.u)))}
function oneArea(codes,area){if(codes.has(area))return [area];if(area.endsWith('X')&&codes.has(area.slice(0,-1)))return [area.slice(0,-1)];return []}
function areaCodes(area){
 const text=String(area||'').trim();if(!text||!GJ)return [];
 const codes=polygonCodes();
 if(text.includes(',')){
  const parts=text.split(',').map(s=>s.trim()).filter(Boolean),ids=[];
  for(const part of parts){const hit=oneArea(codes,part);if(!hit.length)return [];ids.push.apply(ids,hit)}
  return ids;
 }
 return oneArea(codes,text);
}
function whereCopy(h,ids){
 if(!ids.length)return 'The controlled hunt area layer used here does not have a polygon for '+h.area+'.';
 const base=h.area.endsWith('X')?h.area.slice(0,-1):'';
 if(base&&ids.length===1&&ids[0]===base)return 'Area '+h.area+' is an extra-tag hunt. The highlighted boundary is area '+base+', the same controlled hunt area without the X.';
 if(ids.length===1)return 'Area '+ids[0]+', highlighted on the controlled hunt area map.';
 return 'Areas '+ids.join(', ')+', highlighted on the controlled hunt area map. This hunt names more than one area.';
}
async function ensureMap(){
 if(!MAPS[S.sp])throw new Error('no map');
 if(!window.L){const c=document.createElement('link');c.rel='stylesheet';c.href='../find/vendor/leaflet.css';document.head.appendChild(c);await loadJS('../find/vendor/leaflet.js')}
 if(!window.topojson)await loadJS('../find/vendor/topojson-client.min.js');
 const f=MAPS[S.sp];
 if(!GJS[f]){const t=await(await fetch(f)).json();const gj=topojson.feature(t,t.objects.area);gj.features.sort((a,b)=>(b.properties.a||0)-(a.properties.a||0));GJS[f]=gj}
 GJ=GJS[f];
}
function byArea(rows){const m={};rows.forEach(x=>{areaCodes(IH[x.k].area).forEach(u=>{const cur=m[u];if(!cur||x.v>cur.v)m[u]=x})});return m}
async function drawMap(rows){
 const el=$('map');if(!el)return;
 try{await ensureMap()}catch(e){el.innerHTML='<p class="dq">The map could not load. Use the List tab.</p>';return}
 if(!el.isConnected)return;if(LM){LM.remove();LM=null}
 LM=L.map(el,{zoomSnap:.25,minZoom:5,maxZoom:11,scrollWheelZoom:false,tap:true});
 LM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Controlled hunt areas: Idaho Department of Fish and Game');
 const bu=byArea(rows),cnt={};
 const ly=L.geoJSON(GJ,{style:f=>{const u=String(f.properties.u),h=bu[u];return RWMap.fillStyle({hunt:h,fill:h?vcol(h.v):null,none:MC.none,line:MC.sel,odds:h?h.v:null})},
  onEachFeature:(f,l)=>{const u=String(f.properties.u),h=bu[u];if(!h){l.options.interactive=false;return}l.bindTooltip('Area '+u,{sticky:true,direction:'top'});l.on('click',()=>{S.unit=u;if(unitCtl)unitCtl.set(u);S.tab='list';showList(1)})}}).addTo(LM);
 const seen=new Set();GJ.features.forEach(f=>{const u=String(f.properties.u);if(seen.has(u))return;seen.add(u);const h=bu[u];const b=h?bucket(h.v):'none';cnt[b]=(cnt[b]||0)+1});
 fillKey(cnt);LM.fitBounds(ly.getBounds(),{padding:[4,4]});
}
async function drawDetailMap(v){
 const el=$('dmap');if(!el)return;
 try{await ensureMap()}catch(e){return}
 if(!el.isConnected)return;if(DM){DM.remove();DM=null}
 const ids=new Set(String(el.dataset.areas||'').split(',').filter(Boolean));
 const fill=v==null?MC.none:vcol(v);
 DM=L.map(el,{zoomSnap:.25,minZoom:5,maxZoom:11,scrollWheelZoom:false,dragging:true,tap:false});
 DM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Controlled hunt areas: Idaho Department of Fish and Game');
 const on=[];
 L.geoJSON(GJ,{interactive:false,style:f=>RWMap.detailStyle(ids.has(String(f.properties.u)),fill,MC.sel),
  onEachFeature:(f,l)=>{if(ids.has(String(f.properties.u)))on.push(l)}}).addTo(DM);
 on.forEach(l=>l.bindTooltip(String(l.feature.properties.u),{permanent:true,direction:'center',className:'ulab'}));
 if(on.length)DM.fitBounds(L.featureGroup(on).getBounds(),{padding:[18,18],maxZoom:9});
}
function sxAvail(){const s=new Set();for(const h of Object.values(IH)){if(h.sp===S.sp&&h.sex)s.add(h.sex)}return['M','F','E'].filter(x=>s.has(x))}
function paint(){document.querySelectorAll('[data-sp]').forEach(b=>b.classList.toggle('on',b.dataset.sp===S.sp));
 document.querySelectorAll('[data-res]').forEach(b=>b.classList.toggle('on',b.dataset.res===S.res));
 document.querySelectorAll('[data-draw]').forEach(b=>b.classList.toggle('on',+b.dataset.draw===S.draw));
 const av=sxAvail();if(window.RWLong&&RWLong.sexParam)S.sx=RWLong.sexParam(S.sx);if(S.sx&&!av.includes(S.sx))S.sx='';
 const pick=window.RWLong&&RWLong.sexButtons?RWLong.sexButtons(S.sp,S.sx,av):null;
 if(pick){S.sx=pick.sx;if($('sxbox'))$('sxbox').hidden=!pick.shown;$('sxseg').innerHTML=pick.html;$('sxnote').textContent=pick.note;$('sxseg').querySelectorAll('[data-sx]').forEach(b=>b.onclick=()=>{S.sx=b.dataset.sx;paint()});}
 else{if($('sxbox'))$('sxbox').hidden=!(av.includes('M')&&av.includes('F'));}
 const has2=Object.values(IH).some(h=>h.sp===S.sp&&h.draw===2);
 const missing=ORDER.filter(sp=>!Object.values(IH).some(h=>h.sp===sp&&h.draw===2)).map(spName);
 $('d2note').textContent=`IDFG's 2026 odds table has no second-drawing rows for ${missing.join(', ')}.`;
 $('d2note').hidden=has2||S.draw!==2;
 $('ptnote').textContent=`Idaho draws these tags at random, so points don't count. The band does not change if you have applied before.`;
 if(unitCtl){unitCtl.refresh();const el=$('unitq');if(el&&el.value!==S.unit)unitCtl.set(S.unit)}
}
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{S.sp=b.dataset.sp;paint()});
document.querySelectorAll('[data-res]').forEach(b=>b.onclick=()=>{S.res=b.dataset.res;paint()});
document.querySelectorAll('[data-draw]').forEach(b=>b.onclick=()=>{S.draw=+b.dataset.draw;paint()});
$('youth').onchange=e=>{S.youth=e.target.checked?1:0};
$('go').onclick=()=>{S.n=25;showList(1)};
unitCtl=RWUnit.bind({input:$('unitq'),clear:$('unitclr'),list:$('unitlist'),submit:()=>$('go').click(),onChange:v=>{S.unit=v},getUnits(){const s=[];const seen=new Set();for(const h of Object.values(IH)){if(h.sp!==S.sp)continue;const x=String(h.area);if(seen.has(x))continue;seen.add(x);s.push(x)}return s}});
if(Q.get('sp')&&M.species[Q.get('sp')])S.sp=Q.get('sp');
if(Q.get('unit'))S.unit=Q.get('unit');
if(Q.get('res')==='nr')S.res='nr';
if(Q.get('draw')==='2')S.draw=2;
if(Q.get('sx'))S.sx=window.RWLong&&RWLong.sexParam?RWLong.sexParam(Q.get('sx')):(Q.get('sx')==='E'?'':Q.get('sx'));
if(Q.get('youth')==='0'){$('youth').checked=false;S.youth=0}
paint();
if(Q.get('ord')==='hard'||Q.get('ord')==='easy')S.ord=Q.get('ord');
if(Q.get('tab')==='map')S.tab='map';
if(Q.get('go'))showList();
if(Q.get('k')&&IH[Q.get('k')])showDetail(Q.get('k'));
window.RWFindRefresh=function(){const det=$('detail'),out=$('out');if(det&&!det.hidden)return;if(out&&!out.hidden)showList()};
window.__ID={S, FP};
window.__DRAW={max:0,pointsMatter:()=>false,contexts(){const out=[];for(const sp of ORDER)for(const draw of [1,2])for(const res of ['res','nr'])out.push({id:sp+' '+draw+' '+res,apply(){Object.assign(S,{sp,draw,res,sx:'',unit:'',youth:1,focus:'',ord:''})}});return out},setPts(){S.pts=0},list(){return split().show},ordered(dir){const prev=S.ord;S.ord=dir;try{return orderRows(split().show)}finally{S.ord=prev}},measure(x){return RWDraw.measure(()=>idChance(x.k),0)},tie};
})();
