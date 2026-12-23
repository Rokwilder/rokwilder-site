// Nebraska Find Your Hunt. 2025 draw results.
// Preference points: deer, pronghorn, and landowner bull elk. Highest points draw first.
// Bonus points: general bull elk. Resident only.
// Antlerless elk is a lottery. Points do not change that result.
// The public file has bands only. Exact percents render only when a Research Pass file adds raw and window.RW_FP is set.
(function(){
const FP=window.RW_FP===true && typeof EH==='object' && Object.values(EH).some(h=>h&&h.raw);
const pct=v=>{const r=Math.round(v*100);return v>0&&r===0?'under 1%':v<1&&r===100?'over 99%':r+'%'};
const paid=()=>window.RWGate?RWGate.paid():FP;
const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
const H=Object.entries(EH);
const SP={elk:'Elk',deer:'Deer',pronghorn:'Pronghorn'};
const WORD={1:'ALL DREW',0.75:'MOST DREW',0.25:'SOME DREW',0.05:'FEW DREW',0.01:'LONG SHOT',0:'NONE DREW'};
const COL={1:'#263E2C',0.75:'#6F7F4F',0.25:'#C4B28C',0.05:'#D2501F',0.01:'#D2501F'};
const MC={all:'#263E2C',most:'#6F7F4F',some:'#C4B28C',few:'#D2501F',long:'#D2501F',none:'#E8E0D2',line:'#1E1E1C',sel:'#E8E0D2'};
let S={sp:'deer',sx:'',live:'nr',wpn:'',pts:0,unit:'',lo:false,n:25,focus:'',ord:'',tab:'list'};
let unitCtl=null;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function pointKey(h,pts){
  if(h.points==='lottery')return '0';
  const keys=Object.keys(h.bp||{}).map(Number).filter(n=>!Number.isNaN(n)).sort((a,b)=>a-b);
  if(!keys.length)return null;
  if(Object.prototype.hasOwnProperty.call(h.bp,pts)||Object.prototype.hasOwnProperty.call(h.bp,String(pts)))return String(pts);
  let best=null;
  for(const n of keys){if(n<=pts)best=n}
  return best==null?null:String(best);
}
function bandAt(h){
  const k=pointKey(h,S.pts);
  if(k==null)return null;
  return h.bp[k]!=null?h.bp[k]:h.bp[Number(k)];
}
function carried(h){
  if(h.points==='lottery')return false;
  const k=pointKey(h,S.pts);
  return k!=null && Number(k)!==S.pts;
}
function word(v){return WORD[v]||(v>0?'LONG SHOT':'')}
function verdictLine(h,v){
  if(v==null)return 'NO RESULT AT THIS POINT LEVEL';
  const text=(carried(h)?'AT LEAST ':'')+word(v);
  return window.RWSeason?RWSeason.label(NE_META.year,'result',text):text;
}
function oddsHTML(h){
  if(!FP)return '';
  const raw=h.raw;
  const k=pointKey(h,S.pts);
  const row=raw&&k!=null?(raw[k]||raw[Number(k)]):null;
  if(!row||typeof row.rate!=='number')return '<span class="fo"><span class="fpn">No 2025 count at this point level</span></span>';
  return `<div class="fo"><b>${pct(row.rate)}</b> <span>2025 draw result</span></div>`;
}
function eligible(h){
  if(h.sp!==S.sp)return false;
  if(h.landowner && !S.lo)return false;
  if(h.live==='res' && S.live!=='res')return false;
  if(h.live==='nr' && S.live!=='nr')return false;
  if(S.sx && h.sx!==S.sx)return false;
  if(S.wpn && h.wpn!==S.wpn && h.wpn!=='any')return false;
  if(!RWUnit.hit(h.units||[h.unit],S.unit) && !RWUnit.hit([h.name,h.unit],S.unit))return false;
  return true;
}
const rows=()=>H.filter(([,h])=>eligible(h));
function chance(h,pts){const save=S.pts;S.pts=pts;const v=bandAt(h);S.pts=save;return v}
function tie(a,b){return a.h.name.localeCompare(b.h.name)||a.k.localeCompare(b.k)}
function rowMeasure(x){return RWDraw.measure(p=>chance(x.h,p),S.pts)}
function ranked(){
  const list=rows().map(([k,h])=>({k,h,v:bandAt(h)})).filter(x=>x.v!=null&&x.v>0);
  return RWDraw.byDraw(list,row=>RWDraw.spanBand(row.k,null,S.pts),row=>row.v,tie);
}
function rowsInOrder(all){
  if(S.ord==='hard'||S.ord==='easy')return RWDraw.order(all,S.ord,rowMeasure,tie);
  if(S.focus==='land')return all.slice().sort((a,b)=>RWLand.rank(landBand(b.h))-RWLand.rank(landBand(a.h))||b.v-a.v||tie(a,b));
  return all;
}
const liveWord=()=>S.live==='res'?'Nebraska resident':'Out of state';
const whoLine=()=>`${SP[S.sp]} · ${liveWord()}${S.lo?' · landowner hunts included':''} · ${S.pts} point${S.pts===1?'':'s'}`;
function title(h){return esc(h.name)}
function landKey(h){
  if(!h.units||!h.units.length)return null;
  if(h.units.length>1)return null;
  const sp=h.sp==='pronghorn'?'pronghorn':h.sp;
  return sp+':'+h.units[0];
}
function landBand(h){return window.RWLand?RWLand.band('ne',landKey(h)):null}
function landExtra(h,v){
  if(!paid()||!window.RWLand)return '';
  const b=landBand(h);
  const unit=h.units&&h.units.length===1?h.units[0]:'';
  return RWLand.extra({band:b,land:b,voice:'history',odds:RWLand.oddsKind(v),place:h.name,href:unit?RWLand.pkgHref('../','ne',unit,h.sp):''});
}
function harvestHTML(h){
  const root=typeof NE_HARV!=='undefined'?NE_HARV:window.NE_HARV;
  if(!root)return '<h3>Harvest</h3><p class="dq">Harvest was not loaded.</p>';
  let pctv=null, label='';
  if(h.sp==='deer'){
    const name=h.name.indexOf('Statewide')===0?h.name:h.name;
    pctv=root.deer[name]??root.deer[h.unit+' MDCA']??root.deer[h.unit];
    label='2025 deer harvest success for this permit';
  }else if(h.sp==='elk'){
    pctv=root.elk[(h.kind==='bull'?'bull':'antlerless')+'|'+h.unit];
    label='2025 elk harvest success for this unit and permit type';
  }else{
    pctv=root.pronghorn[h.name]??root.pronghorn[h.unit];
    label='2025 pronghorn harvest success';
  }
  if(pctv==null)return '<h3>Harvest</h3><p class="dq">The 2026 recommendations book did not print a 2025 success figure for this hunt. 2026 harvest is not published yet.</p>';
  if(!paid()){
    const kind=RWLand.harvestKind(pctv);
    const band={high:'High (50% or more)',good:'Good (30 to 49%)',fair:'Fair (15 to 29%)',low:'Low (under 15%)'}[kind];
    return `<h3>Harvest</h3><p class="dq">${esc(label)}: ${band}. The exact percent is the Research Pass. Source: 2026 Big Game Recommendations.</p>`;
  }
  return `<h3>Harvest</h3><p class="dq">${esc(label)}: ${pctv}%. This is the 2025 season, from the 2026 Big Game Recommendations. It is not a forecast.</p>`;
}
function card(x,i,full){
  const bits=full?RWLand.splitNext(landExtra(x.h,x.v)):{info:'',next:''};
  return `<li><button class="fh" data-k="${esc(x.k)}"><span class="rk">${i+1}</span><span class="ft">${title(x.h)}</span><span class="fv"><i class="vdot" style="background:${COL[x.v]||'#E8E0D2'}"></i>${verdictLine(x.h,x.v)}</span><span class="fd">${esc(x.h.season)}</span><span class="fd">2025 draw · historical result${x.h.resOnly?' · Nebraska residents only':''}${x.h.landowner?' · landowner hunt':''}</span>${oddsHTML(x.h)}${window.RWHy?RWHy(x.k,null,x.h.points==='lottery'?0:S.pts):''}${bits.info}</button>${bits.next}</li>`;
}
function sampleUnits(){
  if(S.sp==='deer')return ['Frenchman'];
  if(S.sp==='elk')return ['5'];
  return ['North Sioux','Banner North'];
}
function sampleRows(){
  const want=new Set(sampleUnits());
  return rows().filter(([,h])=>(h.units||[]).some(u=>want.has(u))||want.has(h.unit)).map(([k,h])=>({k,h,v:bandAt(h)})).filter(x=>x.v!=null);
}
function showList(sc){
  const o=$('out');$('detail').hidden=true;o.hidden=false;if(LM&&S.tab!=='map'){LM.remove();LM=null}if(DM){DM.remove();DM=null}
  const all=rowsInOrder(ranked());
  const note=`<p class="note">Bands are the 2025 draw result at this point level. They are not a chance in a future draw. Hunts where none drew stay off the list. 2026 draw results were not posted. Not a guarantee. Check the current Nebraska Game and Parks guide before you apply.</p>`+(paid()?`<p class="note">${RWLand.pageNote('ne')}</p>`:'');
  if(!paid()){
    const samples=RWGate.takePerUnit(sampleRows(),x=>x.h.unit);
    o.innerHTML=RWGate.freeShell({count:all.length,species:(SP[S.sp]||'hunt').toLowerCase(),who:esc(whoLine())+'.',pricing:'../pricing.html',sampleNote:`<b>Sample.</b> ${sampleUnits().join(' and ')} only, up to 3 hunts from each. This is not your whole list.`,samplesHtml:samples.length?`<ol class="fl">`+samples.map((x,i)=>card(x,i,false)).join('')+'</ol>':''});
    o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));
    if(sc)RWGate.scrollResult(document.getElementById('nomatch')||o);
    return;
  }
  const tabs=mapTabs();
  if(S.tab==='map'){
    o.innerHTML=`<h2 id="lt">${all.length} hunt${all.length===1?'':'s'} you can draw</h2>`+tabs+`<p class="dq">${esc(whoLine())}. Colored units have at least one hunt you can draw. The color is the best 2025 result among hunts that name that unit.</p>`+mapKey()+`<div id="map" class="gmap" aria-label="Map of Nebraska hunt units"></div>`+mapCred()+note;
    o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;showList()});
    drawMap(all);if(sc)RWGate.scrollResult(o);return;
  }
  o.innerHTML=`<h2 id="lt">${all.length} hunt${all.length===1?'':'s'} you can draw</h2>`+tabs+RWDraw.bar(S.ord,true)+`<p class="dq">${esc(whoLine())}. Tap a hunt for the other point levels, harvest, and the unit map.</p><ol class="fl">`+all.slice(0,S.n).map((x,i)=>card(x,i,true)).join('')+`</ol>`+(all.length>S.n?`<button class="btn o big2" id="more">Show more</button>`:'')+(all.length?'':`<p class="dq">No hunts you can draw with these choices.</p>`)+note;
  o.querySelectorAll('.fh').forEach(b=>b.onclick=()=>showDetail(b.dataset.k,1));
  o.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;showList()});
  RWDraw.wire(o,v=>{S.ord=v;showList()});
  if($('more'))$('more').onclick=()=>{S.n+=25;showList()};
  if(sc)RWGate.scrollResult(o);
}
function ladder(h){
  const pts=Object.keys(h.bp).sort((a,b)=>Number(a)-Number(b));
  const label=h.points==='bonus'?'Bonus points':h.points==='lottery'?'Lottery':'Preference points';
  return `<p class="lh">2025 result by point level</p><table class="dt"><tr><th>${label}</th><th>Result</th></tr>`+pts.map(n=>{const v=h.bp[n];return `<tr class="${String(n)===String(h.points==='lottery'?0:S.pts)?'on':''}"><td>${esc(n)}</td><td>${word(v)}</td></tr>`}).join('')+'</table><p class="dq">Words only. A level is listed when that table had a row. If your points are higher than a listed level, the list uses the best result at or below your points and says at least.</p>';
}
async function showDetail(k,sc){
  const h=EH[k];if(!h)return;
  if(!paid() && !sampleUnits().includes(h.unit) && !(h.units||[]).some(u=>sampleUnits().includes(u))){showList(sc);return}
  const v=bandAt(h);const o=$('detail');$('out').hidden=true;o.hidden=false;
  if(LM){LM.remove();LM=null}if(DM){DM.remove();DM=null}
  const ids=h.units||[];
  const where=ids.length?`<h3>Where this hunt is</h3><p class="dq">${esc(h.name)}. ${ids.length>1?'This hunt covers more than one unit. The color is the result for the whole hunt.':''}</p><div id="dmap" class="gmap dm" data-units="${esc(ids.join('|'))}" aria-label="Map of this hunt unit"></div>${mapCred()}`:'';
  o.innerHTML=`<button class="btn big2" id="back">Back to the list</button><h2>${title(h)}</h2><p class="dq">${esc(whoLine())}</p><div class="fv"><i class="vdot" style="background:${COL[v]||'#E8E0D2'}"></i>${verdictLine(h,v)}</div>${oddsHTML(h)}${window.RWHy?RWHy(k,null,h.points==='lottery'?0:S.pts):''}<p class="how">${h.season&&h.season.toLowerCase().startsWith(String(h.wlab).toLowerCase())?'':esc(h.wlab)+'. '}${esc(h.season)} ${h.resOnly?'This draw is for Nebraska residents only. ':''}${h.landowner?'This draw is for qualifying landowners. ':''}${h.points==='bonus'?'General bull elk uses bonus points and is resident only. ':''}${h.points==='lottery'?'This antlerless elk draw is a lottery. Points do not change it. ':''}${h.points==='preference'?'This draw uses preference points. Applicants with the most points are drawn first. ':''}This is a 2025 result, not a forecast.</p>${ladder(h)}${harvestHTML(h)}${landExtra(h,v)}${where}<p class="note">Source: <a href="${esc(NE_META.pages.results2025)}">2025 Nebraska Draw Results</a>. Seasons: <a href="${esc(NE_META.pages.seasons)}">2026 season dates</a>.</p>`;
  $('back').onclick=()=>showList(1);
  if($('dmap'))drawDetailMap(v,h);
  if(sc)RWGate.scrollResult(o);
}
function mapFile(){return S.sp==='deer'?'deer.json':S.sp==='elk'?'elk.json':'pronghorn.json'}
function mapTabs(){return `<div class="tabs" role="tablist"><button type="button" class="tb${S.tab==='list'?' on':''}" data-tab="list">List</button><button type="button" class="tb${S.tab==='map'?' on':''}" data-tab="map">Map</button></div>`}
function mapCred(){return `<p class="mapcred"><b>Hunt unit boundaries: Nebraska Game and Parks Commission.</b> Lines are simplified. Deer, elk, and pronghorn use separate official unit maps. The written boundary is the one that counts.</p>`}
function mapKey(){
  const items=[['all','All drew',MC.all],['most','Most drew',MC.most],['some','Some drew',MC.some],['few','Few drew',MC.few],['long','Long shot',MC.long],['none','Nobody drew',MC.none]];
  return `<div class="mkey" id="mkey" role="group" aria-label="Map key"><p class="mkh">Map key: the color is the best 2025 result among hunts that name that unit</p><ul>`+items.map(([b,w,c])=>`<li data-b="${b}"><i class="sw" style="background:${c}" aria-hidden="true"></i><span class="mkt"><b>${w}</b><span class="mkn"></span></span></li>`).join('')+'</ul></div>';
}
function fillKey(cnt){document.querySelectorAll('#mkey li[data-b]').forEach(li=>{const n=cnt[li.dataset.b]||0,s=li.querySelector('.mkn');li.classList.toggle('zero',!n);s.textContent=n?` · ${n} unit${n===1?'':'s'}`:' · none'})}
const bucket=v=>v>=1?'all':v>=0.75?'most':v>=0.25?'some':v>=0.05?'few':v>0?'long':'none';
let LM=null,DM=null,GJ=null,GJSp='';
const loadJS=src=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=no;document.head.appendChild(e)});
async function ensureMap(){
  if(!window.L){const c=document.createElement('link');c.rel='stylesheet';c.href='../find/vendor/leaflet.css';document.head.appendChild(c);await loadJS('../find/vendor/leaflet.js')}
  if(!window.topojson)await loadJS('../find/vendor/topojson-client.min.js');
  if(!GJ||GJSp!==S.sp){const t=await(await fetch(mapFile())).json();GJ=topojson.feature(t,t.objects.area);GJSp=S.sp}
}
function byUnit(list){
  const m={};
  list.forEach(x=>{(x.h.units||[]).forEach(u=>{const cur=m[u];if(!cur||x.v>cur.v)m[u]=x})});
  return m;
}
async function drawMap(list){
  const el=$('map');if(!el)return;
  try{await ensureMap()}catch(e){el.innerHTML='<p class="dq">The map could not load. Use the List tab.</p>';return}
  if(!el.isConnected)return;if(LM){LM.remove();LM=null}
  LM=L.map(el,{zoomSnap:.25,minZoom:5,maxZoom:11,scrollWheelZoom:false,tap:true});
  LM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Hunt units: Nebraska Game and Parks Commission');
  const bu=byUnit(list),cnt={};
  const ly=L.geoJSON(GJ,{style:f=>{const u=String(f.properties.u),h=bu[u];return RWMap.fillStyle({hunt:h,fill:h?(COL[h.v]||MC.few):null,none:MC.none,line:MC.sel,odds:h?h.v:null})},
    onEachFeature:(f,l)=>{const u=String(f.properties.u),h=bu[u];if(!h){l.options.interactive=false;return}l.bindTooltip(String(f.properties.n||u),{sticky:true,direction:'top'});l.on('click',()=>{S.unit=u;if(unitCtl)unitCtl.set(u);S.tab='list';showList(1)})}}).addTo(LM);
  const seen=new Set();GJ.features.forEach(f=>{const u=String(f.properties.u);if(seen.has(u))return;seen.add(u);const h=bu[u];const b=h?bucket(h.v):'none';cnt[b]=(cnt[b]||0)+1});
  fillKey(cnt);LM.fitBounds(ly.getBounds(),{padding:[4,4]});
}
async function drawDetailMap(v,h){
  const el=$('dmap');if(!el)return;
  try{await ensureMap()}catch(e){return}
  if(!el.isConnected)return;if(DM){DM.remove();DM=null}
  const ids=new Set(String(el.dataset.units||'').split('|').filter(Boolean));
  const fill=COL[v]||MC.few;
  DM=L.map(el,{zoomSnap:.25,minZoom:5,maxZoom:11,scrollWheelZoom:false,dragging:true,tap:false});
  DM.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Hunt units: Nebraska Game and Parks Commission');
  const on=[];
  L.geoJSON(GJ,{interactive:false,style:f=>RWMap.detailStyle(ids.has(String(f.properties.u)),fill,MC.sel),
    onEachFeature:(f,l)=>{if(ids.has(String(f.properties.u)))on.push(l)}}).addTo(DM);
  on.forEach(l=>l.bindTooltip(String(l.feature.properties.n||l.feature.properties.u),{permanent:true,direction:'center',className:'ulab'}));
  if(on.length)DM.fitBounds(L.featureGroup(on).getBounds(),{padding:[18,18],maxZoom:9});
}
function maxPts(){let m=0;for(const [,h] of H){if(h.sp!==S.sp)continue;for(const p of Object.keys(h.bp||{}))m=Math.max(m,Number(p)||0)}return m}
function paint(){
  document.querySelectorAll('[data-sp]').forEach(b=>b.classList.toggle('on',b.dataset.sp===S.sp));
  document.querySelectorAll('[data-live]').forEach(b=>b.classList.toggle('on',b.dataset.live===S.live));
  const sx=S.sp==='elk'?[['','Any elk'],['M','Bull'],['F','Antlerless']]:[];
  $('sxbox').hidden=!sx.length;
  if(sx.length){$('sxseg').innerHTML=sx.map(x=>`<button data-sx="${x[0]}" class="${S.sx===x[0]?'on':''}">${x[1]}</button>`).join('');$('sxseg').querySelectorAll('button').forEach(b=>b.onclick=()=>{S.sx=b.dataset.sx;paint()})}
  else S.sx='';
  const wpns=[];
  for(const [,h] of H){if(h.sp===S.sp&&h.wpn&&h.wpn!=='any'&&!wpns.includes(h.wpn))wpns.push(h.wpn)}
  $('wpnbox').hidden=wpns.length<1;
  if(S.wpn&&!wpns.includes(S.wpn))S.wpn='';
  const wlab={firearm:'Firearm',bow:'Archery',muz:'Muzzleloader'};
  $('wpnseg').innerHTML=[['', 'All hunts']].concat(wpns.map(w=>[w,wlab[w]||w])).map(x=>`<button data-wpn="${x[0]}" class="${S.wpn===x[0]?'on':''}">${x[1]}</button>`).join('');
  $('wpnseg').querySelectorAll('button').forEach(b=>b.onclick=()=>{S.wpn=b.dataset.wpn;paint()});
  const lotteryOnly=S.sp==='elk'&&S.sx==='F';
  $('ptsbox').hidden=lotteryOnly;
  $('plbl').textContent=S.sp==='elk'&&S.sx!=='F'?'How many bonus or preference points do you have?':'How many preference points do you have?';
  $('ptnote').textContent=S.sp==='elk'?'General bull elk uses bonus points and is for Nebraska residents. Landowner bull elk uses preference points. Antlerless elk is a lottery, so points do not change that result.':'Preference points. Applicants with the most points are drawn first.';
  if(lotteryOnly)S.pts=0;
  const mx=maxPts();S.pts=Math.max(0,Math.min(S.pts,mx||0));$('pv').textContent=S.pts;
  let note='';
  if(S.live==='nr'&&S.sp==='elk'&&!S.lo)note='Out-of-state hunters do not get general elk draws. Those are Nebraska residents only. Check landowner hunts if you own qualifying land in the unit.';
  if(S.live==='nr'&&S.sp==='pronghorn')note='Out-of-state hunters can apply only for statewide archery pronghorn. Firearm and muzzleloader pronghorn draws are resident only.';
  if(S.live==='res'&&S.sp==='deer')note='Resident deer draws are Frenchman and Platte. Other deer permits are sold, not drawn.';
  if(S.live==='nr'&&S.sp==='deer')note='Out-of-state deer draws are the 12 nonresident draw hunts, including statewide archery and statewide muzzleloader.';
  $('resnote').textContent=note;
  $('resnote').hidden=!note;
  if(unitCtl){unitCtl.refresh();const el=$('unitq');if(el&&el.value!==S.unit)unitCtl.set(S.unit)}
}
document.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>{S.sp=b.dataset.sp;S.sx='';S.wpn='';S.pts=0;GJ=null;paint()});
document.querySelectorAll('[data-live]').forEach(b=>b.onclick=()=>{S.live=b.dataset.live;paint()});
$('lo').onchange=()=>{S.lo=$('lo').checked;paint()};
$('pm').onclick=()=>{S.pts=Math.max(0,S.pts-1);paint()};
$('pp').onclick=()=>{S.pts=Math.min(maxPts(),S.pts+1);paint()};
$('go').onclick=()=>{S.n=25;showList(1)};
unitCtl=RWUnit.bind({input:$('unitq'),clear:$('unitclr'),list:$('unitlist'),submit:()=>$('go').click(),onChange:v=>{S.unit=v},getUnits(){const s=[];const seen=new Set();for(const [,h] of H){if(h.sp!==S.sp)continue;for(const u of (h.units||[h.unit])){if(seen.has(u))continue;seen.add(u);s.push(u)}}return s}});
if(Q.get('sp')&&SP[Q.get('sp')])S.sp=Q.get('sp');
if(Q.get('live')==='nr'||Q.get('live')==='res')S.live=Q.get('live');
if(Q.get('pts'))S.pts=+Q.get('pts')||0;
if(Q.get('unit'))S.unit=Q.get('unit');
if(Q.get('tab')==='map')S.tab='map';
if(Q.get('sx'))S.sx=Q.get('sx');
paint();
if(Q.get('go'))showList();
window.RWFindRefresh=function(){const det=$('detail'),out=$('out');if(det&&!det.hidden)return;if(out&&!out.hidden)showList()};
window.__NE={S,eligible,bandAt};
window.__DRAW={pointsMatter:()=>true,contexts(){return [{id:'ne',apply(){}}]},maxFor(){return maxPts()},setPts(p){S.pts=p},list(){return ranked()},ordered(dir){const prev=S.ord;S.ord=dir;try{return rowsInOrder(ranked())}finally{S.ord=prev}},measure:rowMeasure,tie};
})();
