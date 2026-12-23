// UnitIQ: Maps for no signal.
// Saves a unit map on the phone: the USGS topo map for the unit, the unit outline, and the member's own package pins.
// Opens it with no cell service. The blue dot comes from the phone's GPS and never leaves the phone.
// Who can save: Research Pass members save any unit in their states. Package owners save their package unit with its pins.
// Pins come from the member's own package files (GPX or KML) through /api/packages/download, so the paywall stays on the server.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
// The sample preview only runs off the live site, so it can't be used to skip the Research Pass on rokwilder.com.
const DEMO=Q.get('demo')==='1'&&!/(^|\.)rokwilder\.com$/i.test(location.hostname);
const TILE='https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}';
const TILES='rw-tiles-v1';
const MINZ=8, MAXZ=14, MAXTILES=1800, AVG_KB=24;
const STATES={CO:'Colorado',UT:'Utah',AZ:'Arizona',WY:'Wyoming',ID:'Idaho',NV:'Nevada',MT:'Montana',NM:'New Mexico',NE:'Nebraska'};
const SPN={elk:'Elk',deer:'Deer',pronghorn:'Pronghorn'};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let acct=null, units=null, plan=null, map=null, me=null, meRing=null, watch=null, current=null, unitLayer=null;

// ---------- where the unit outlines live (same files the Find Your Hunt maps use) ----------
function bndFile(st,sp){
  switch(st){
    case 'CO':return ['../find/gmu.json','gmu'];
    case 'UT':return ['../utah/bnd.json','ut_bnd'];
    case 'WY':return ['../wyoming/'+sp+'.json','area'];
    case 'ID':return ['../idaho/'+sp+'.json','area'];
    case 'NV':return ['../nevada/units.json','area'];
    case 'MT':return ['../montana/'+(sp==='pronghorn'?'antelope':sp)+'.json','area'];
    case 'NM':return ['../newmexico/gmu.json','area'];
    case 'NE':return ['../nebraska/'+(sp==='pronghorn'?'pronghorn':sp)+'.json','area'];
    default:return null; // Arizona: no unit outlines on the site yet.
  }
}
const norm=v=>String(v==null?'':v).trim().toUpperCase().replace(/^UNIT\s+/,'').replace(/^0+(?=\w)/,'');
async function outline(st,sp,unit){
  const b=bndFile(st,sp);if(!b)return null;
  const r=await fetch(b[0]);if(!r.ok)return null;
  const t=await r.json();const fc=topojson.feature(t,t.objects[b[1]]);
  const want=norm(unit);
  const hit=fc.features.filter(f=>norm(f.properties.u)===want||norm(f.properties.n)===want);
  return hit.length?{type:'FeatureCollection',features:hit.map(f=>({type:'Feature',properties:{u:String(unit)},geometry:f.geometry}))}:null;
}

// ---------- phone storage ----------
function idb(){return new Promise((res,rej)=>{const r=indexedDB.open('unitiq-offline',1);r.onupgradeneeded=()=>r.result.createObjectStore('maps',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
async function store(mode,fn){const d=await idb();return new Promise((res,rej)=>{const t=d.transaction('maps',mode);const q=fn(t.objectStore('maps'));t.oncomplete=()=>res(q?q.result:undefined);t.onerror=()=>rej(t.error)})}
const allMaps=()=>store('readonly',s=>s.getAll());
const getMap=id=>store('readonly',s=>s.get(id));
const putMap=m=>store('readwrite',s=>s.put(m));
const delMap=id=>store('readwrite',s=>s.delete(id));

// ---------- tile math ----------
const tx=(lon,z)=>Math.floor((lon+180)/360*Math.pow(2,z));
const ty=(lat,z)=>{const r=lat*Math.PI/180;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*Math.pow(2,z))};
function tileUrls(b){
  // b = [west, south, east, north]
  for(let top=MAXZ;top>=11;top--){
    const out=[];
    for(let z=MINZ;z<=top;z++){
      const x0=tx(b[0],z),x1=tx(b[2],z),y0=ty(b[3],z),y1=ty(b[1],z);
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)out.push(TILE.replace('{z}',z).replace('{y}',y).replace('{x}',x));
    }
    if(out.length<=MAXTILES||top===11)return {urls:out,maxZ:top};
  }
}
function boundsOf(geo,pins){
  let w=180,s=90,e=-180,n=-90;
  const add=(x,y)=>{if(x<w)w=x;if(x>e)e=x;if(y<s)s=y;if(y>n)n=y};
  const walk=c=>{if(typeof c[0]==='number')add(c[0],c[1]);else c.forEach(walk)};
  if(geo)geo.features.forEach(f=>walk(f.geometry.coordinates));
  (pins||[]).forEach(p=>add(p.lon,p.lat));
  if(w>e)return null;
  const px=Math.max((e-w)*.06,.01), py=Math.max((n-s)*.06,.01);
  return [w-px,s-py,e+px,n+py];
}
function insideGeo(geo,lon,lat){
  if(!geo)return null;
  let inAny=false;
  for(const f of geo.features){
    const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];
    for(const p of polys){
      let c=false;
      p.forEach((r,ri)=>{let ins=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if(((yi>lat)!==(yj>lat))&&(lon<(xj-xi)*(lat-yi)/(yj-yi)+xi))ins=!ins}if(ins)c=!c});
      if(c)inAny=true;
    }
  }
  return inAny;
}

// ---------- package pins (GPX or KML) ----------
function parsePins(text){
  const doc=new DOMParser().parseFromString(text,'application/xml');
  const pins=[];
  doc.querySelectorAll('wpt').forEach(w=>{
    const lat=parseFloat(w.getAttribute('lat')),lon=parseFloat(w.getAttribute('lon'));
    if(isFinite(lat)&&isFinite(lon))pins.push({lat,lon,name:(w.querySelector('name')||{}).textContent||'Pin',note:(w.querySelector('desc')||{}).textContent||''});
  });
  doc.querySelectorAll('Placemark').forEach(pm=>{
    const c=pm.querySelector('Point coordinates');if(!c)return;
    const [lon,lat]=c.textContent.trim().split(',').map(Number);
    if(isFinite(lat)&&isFinite(lon))pins.push({lat,lon,name:(pm.querySelector('name')||{}).textContent||'Pin',note:(pm.querySelector('description')||{}).textContent||''});
  });
  return pins.slice(0,500);
}
async function packagePins(p){
  const f=(p.files||[]).find(x=>/\.gpx$/i.test(x.name))||(p.files||[]).find(x=>/\.kml$/i.test(x.name));
  if(!f)return [];
  const url=p.sample?'sample-pins.gpx':RW.API+'/api/packages/download?e='+encodeURIComponent(p.id)+'&f='+encodeURIComponent(f.name);
  const r=await fetch(url,{credentials:p.sample?'same-origin':'include',cache:'no-store'});
  if(!r.ok)throw new Error('pins');
  return parsePins(await r.text());
}

// ---------- screens ----------
function show(id){['home','pick','ready','done','view'].forEach(s=>{$(s).hidden=s!==id});window.scrollTo(0,0);if(id!=='view')stopWatch()}
const mb=n=>n<1?'under 1 MB':'about '+Math.round(n)+' MB';
function day(t){try{return new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}catch(e){return ''}}

async function paintSaved(){
  let list=[];try{list=await allMaps()}catch(e){list=[]}
  list.sort((a,b)=>b.savedAt-a.savedAt);
  $('saved').innerHTML=list.length?list.map(m=>'<div class="savedmap"><h3>'+esc(m.title)+'</h3><p class="fine3">Saved '+esc(day(m.savedAt))+' · '+esc(mb(m.mb))+(m.pins.length?' · '+m.pins.length+' pins':'')+'</p><div class="row"><button type="button" class="bigbtn" data-open="'+esc(m.id)+'">Open map</button><button type="button" class="bigbtn del" data-del="'+esc(m.id)+'" aria-label="Delete '+esc(m.title)+'">Delete</button></div></div>').join('')
    :'<p>No maps saved on this phone yet.</p>';
}

function canUnits(){return DEMO||(acct&&acct.loggedIn&&acct.fullpass&&acct.fullpass.active)}
function paintPick(){
  const pk=(acct&&acct.packages||[]).filter(p=>p.ready);
  const waiting=(acct&&acct.packages||[]).filter(p=>!p.ready);
  let h='';
  if(pk.length){
    h+='<h2>My Scouting Packages</h2>'+pk.map((p,i)=>'<button type="button" class="pkgbtn" data-pkg="'+i+'"><b>'+esc(STATES[p.state]||p.state)+(p.state==='UT'?' ':' Unit ')+esc(p.unit)+', '+esc((SPN[p.species]||p.species).toLowerCase())+'</b>Your package map with your pins</button>').join('');
  }
  if(waiting.length)h+='<p class="fine3">'+waiting.length+' package'+(waiting.length>1?'s are':' is')+' still being prepared. You can save '+(waiting.length>1?'them':'it')+' once the files are ready.</p>';
  $('pkgpick').innerHTML=h;
  $('pkgpick').querySelectorAll('[data-pkg]').forEach(b=>b.onclick=()=>choosePackage(pk[+b.dataset.pkg]));
  if(!acct||!acct.loggedIn){
    $('unitform').hidden=true;$('unitlock').hidden=false;
    $('unitlock').innerHTML='<div class="lockbox"><p>Log in to save maps. Saving unit maps comes with the Research Pass, and package owners can save their package map with its pins.</p><a class="bigbtn" href="../login.html?next=member/offline.html">Log in</a></div>';
  }else if(!canUnits()){
    $('unitform').hidden=true;$('unitlock').hidden=false;
    $('unitlock').innerHTML='<div class="lockbox"><p>Saving any unit map comes with the Research Pass. '+(pk.length?'Your package map above is already yours to save.':'')+'</p><p class="fine3">The Research Pass is bought on rokwilder.com. Then log in here with the same email.</p></div>';
  }else{
    $('unitform').hidden=false;$('unitlock').hidden=true;
    const states=Object.keys(STATES).filter(s=>DEMO||RW.hasFullPass(acct,s.toLowerCase()));
    $('st').innerHTML=states.map(s=>'<option value="'+s+'">'+STATES[s]+'</option>').join('');
    fillUnits();
  }
}
function fillUnits(){
  const st=$('st').value,sp=$('sp').value;
  const list=(units&&units[st]&&units[st][sp])||[];
  $('un').innerHTML=list.map(u=>'<option value="'+esc(u)+'">'+(st==='UT'?'':'Unit ')+esc(u)+'</option>').join('');
}

async function choosePackage(p){
  $('pickmsg').className='say';$('pickmsg').textContent='Getting your package map.';
  try{
    const geo=await outline(p.state,p.species,p.unit);
    let pins=[];try{pins=await packagePins(p)}catch(e){pins=null}
    if(pins===null){$('pickmsg').className='say err';$('pickmsg').textContent='Your pins did not load. Check your signal and try again. Nothing was saved.';return}
    prepare({kind:'package',state:p.state,species:p.species,unit:p.unit,geo,pins,
      title:(STATES[p.state]||p.state)+(p.state==='UT'?' ':' Unit ')+p.unit+' '+(SPN[p.species]||p.species).toLowerCase()+' package'+(p.sample?' (sample)':'')});
  }catch(e){$('pickmsg').className='say err';$('pickmsg').textContent='That map did not load. Check your signal and try again. Nothing was saved.'}
}
async function chooseUnit(){
  const st=$('st').value,sp=$('sp').value,un=$('un').value;
  if(!un)return;
  $('pickmsg').className='say';$('pickmsg').textContent='Getting the unit map.';
  let geo=null;try{geo=await outline(st,sp,un)}catch(e){geo=null}
  if(!geo){$('pickmsg').className='say err';$('pickmsg').textContent=st==='AZ'?'Arizona unit outlines are not in the app yet. If you have an Arizona Scouting Package, save it from My Scouting Packages above.':'We could not find the outline for that unit. Pick another unit or email support@rokwilder.com.';return}
  prepare({kind:'unit',state:st,species:sp,unit:un,geo,pins:[],title:STATES[st]+(st==='UT'?' ':' Unit ')+un+' '+SPN[sp].toLowerCase()});
}
function prepare(p){
  const b=boundsOf(p.geo,p.pins);
  if(!b){$('pickmsg').className='say err';$('pickmsg').textContent='This package has no map area yet. Email support@rokwilder.com.';return}
  const t=tileUrls(b);
  plan=Object.assign(p,{bounds:b,tiles:t.urls,maxZ:t.maxZ,mb:t.urls.length*AVG_KB/1024});
  $('pickmsg').textContent='';
  $('readyh').textContent=p.title;
  $('readylist').innerHTML='<li>Topo map with roads, trails, creeks and contour lines</li>'+(p.geo?'<li>The unit outline</li>':'')+(p.pins.length?'<li>Your '+p.pins.length+' package pins</li>':(p.kind==='package'?'<li>No pins file in this package yet</li>':''))+'<li>The blue dot that shows where you are</li>';
  $('readysize').textContent='This takes '+mb(plan.mb)+' on your phone. Use Wi-Fi if you can. Keep this screen open until it says Saved.';
  $('prog').hidden=true;$('dosave').hidden=false;$('dosave').disabled=false;$('readyback').hidden=false;
  show('ready');
}
async function doSave(){
  if(!plan)return;
  $('dosave').disabled=true;$('readyback').hidden=true;$('prog').hidden=false;
  try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
  const cache=await caches.open(TILES);
  const urls=plan.tiles;let done=0,bad=0,bytes=0;
  const say=()=>{$('progfill').style.width=Math.round(done/urls.length*100)+'%';$('progtxt').textContent='Saving the map. '+done+' of '+urls.length+' pieces.'};
  say();
  let i=0;
  async function worker(){
    while(i<urls.length){
      const u=urls[i++];
      try{
        const hit=await cache.match(u);
        if(!hit){const r=await fetch(u,{mode:'cors'});if(r.ok){const bl=await r.clone().blob();bytes+=bl.size;await cache.put(u,r)}else bad++}
      }catch(e){bad++}
      done++;if(done%10===0||done===urls.length)say();
    }
  }
  await Promise.all([worker(),worker(),worker(),worker(),worker(),worker()]);
  if(bad>urls.length*.2){
    $('progtxt').textContent='The signal dropped and part of the map did not save. Tap Save this map to try again. It picks up where it left off.';
    $('dosave').disabled=false;$('readyback').hidden=false;return;
  }
  const id=plan.kind+'-'+plan.state+'-'+plan.species+'-'+plan.unit;
  const rec={id,title:plan.title,kind:plan.kind,state:plan.state,species:plan.species,unit:plan.unit,geo:plan.geo,pins:plan.pins,bounds:plan.bounds,maxZ:plan.maxZ,tiles:plan.tiles,mb:bytes?bytes/1048576:plan.mb,savedAt:Date.now(),sample:DEMO};
  await putMap(rec);
  current=rec;
  $('donetxt').textContent=rec.title+' now works with no signal. Open it anytime from UnitIQ, Maps for no signal.'+(bad?' A few small pieces at the edges did not save.':'');
  show('done');
}
async function removeMap(id){
  if(!confirm('Delete this saved map from your phone? You can save it again later.'))return;
  const m=await getMap(id);const others=(await allMaps()).filter(x=>x.id!==id);
  const keep=new Set();others.forEach(o=>(o.tiles||[]).forEach(u=>keep.add(u)));
  const cache=await caches.open(TILES);
  for(const u of (m&&m.tiles)||[])if(!keep.has(u))await cache.delete(u);
  await delMap(id);paintSaved();
}

// ---------- the map ----------
function stopWatch(){if(watch!=null&&navigator.geolocation){navigator.geolocation.clearWatch(watch)}watch=null}
async function openMap(id){
  const m=await getMap(id);if(!m)return;
  current=m;show('view');
  $('viewh').textContent=m.title;
  if(map){map.remove();map=null;me=null;meRing=null}
  const b=m.bounds;
  map=L.map('omap',{zoomSnap:.5,minZoom:MINZ,maxZoom:Math.max(m.maxZ+1,12),maxBounds:[[b[1]-.3,b[0]-.3],[b[3]+.3,b[2]+.3]],tap:true});
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>').addAttribution('Topo: USGS The National Map');
  L.tileLayer(TILE,{minZoom:MINZ,maxZoom:Math.max(m.maxZ+1,12),maxNativeZoom:m.maxZ,bounds:[[b[1],b[0]],[b[3],b[2]]],crossOrigin:true}).addTo(map);
  unitLayer=m.geo?L.geoJSON(m.geo,{interactive:false,style:{color:'#c8792f',weight:4,opacity:.95,fill:true,fillColor:'#c8792f',fillOpacity:.06}}).addTo(map):null;
  m.pins.forEach((p,i)=>L.marker([p.lat,p.lon],{icon:L.divIcon({className:'',html:'<div class="rwpin" style="width:26px;height:26px">'+(i+1)+'</div>',iconSize:[26,26],iconAnchor:[13,13]}),title:p.name}).addTo(map).bindPopup('<b>'+esc(p.name)+'</b>'+(p.note?'<br>'+esc(p.note):'')));
  map.fitBounds(unitLayer?unitLayer.getBounds():[[b[1],b[0]],[b[3],b[2]]],{padding:[10,10]});
  $('pinsh').hidden=!m.pins.length;
  $('pins').innerHTML=m.pins.map(p=>'<li><b>'+esc(p.name)+'</b><span class="fine3">'+p.lat.toFixed(5)+', '+p.lon.toFixed(5)+'</span></li>').join('');
  $('where').textContent='Tap "Show where I am" to see the blue dot.';
  if(Q.get('locate')==='1')locate();
}
function locate(){
  if(!navigator.geolocation){$('where').textContent='This phone can\'t share its location.';return}
  $('where').textContent='Looking for your location. Outside with a clear sky works best.';
  stopWatch();
  let first=true;
  watch=navigator.geolocation.watchPosition(pos=>{
    const ll=[pos.coords.latitude,pos.coords.longitude],acc=pos.coords.accuracy||0;
    if(!me){meRing=L.circle(ll,{radius:acc,color:'#1a73e8',weight:1,fillColor:'#1a73e8',fillOpacity:.15,interactive:false}).addTo(map);
      me=L.marker(ll,{icon:L.divIcon({className:'',html:'<div class="rwme"></div>',iconSize:[20,20],iconAnchor:[10,10]}),title:'You are here',zIndexOffset:1000}).addTo(map)}
    else{me.setLatLng(ll);meRing.setLatLng(ll).setRadius(acc)}
    if(first){if(!map.getBounds().pad(-.1).contains(ll))map.setView(ll,Math.max(map.getZoom(),12));first=false}
    const ins=insideGeo(current&&current.geo,ll[1],ll[0]);
    const u=current?(current.state==='UT'?current.unit:'Unit '+current.unit):'';
    const ft=Math.round(acc*3.28084);
    $('where').textContent=(ins===true?'You are inside '+u+'. ':ins===false?'You are outside '+u+'. ':'')+'The blue dot is good to about '+(ft>5280?(ft/5280).toFixed(1)+' miles':ft+' feet')+'.';
  },err=>{
    $('where').textContent=err.code===1?'Location is off for UnitIQ. Turn it on in your phone\'s Settings, then tap Show where I am again.':'We could not find your location yet. Step outside and try again.';
  },{enableHighAccuracy:true,maximumAge:5000,timeout:30000});
}

// ---------- start ----------
function signal(){$('nosig').hidden=navigator.onLine}
async function start(){
  if(DEMO)$('demo').hidden=false;
  signal();addEventListener('online',signal);addEventListener('offline',signal);
  if('serviceWorker' in navigator){try{await navigator.serviceWorker.register('sw.js',{scope:'./'})}catch(e){}}
  $('saved').addEventListener('click',ev=>{const o=ev.target.closest('[data-open]'),d=ev.target.closest('[data-del]');if(o)openMap(o.dataset.open);if(d)removeMap(d.dataset.del)});
  $('startsave').onclick=async()=>{
    if(!navigator.onLine){alert('You need a signal to save a new map. Your saved maps still work.');return}
    show('pick');$('pickmsg').textContent='Checking your account.';
    if(!acct){
      if(DEMO)acct={loggedIn:true,sample:true,fullpass:{active:true,states:Object.keys(STATES)},packages:[{id:'sample',sample:true,state:'CO',species:'elk',unit:'12',ready:true,files:[{name:'sample-pins.gpx'}]}]};
      else{try{acct=await RW.account()}catch(e){acct=null}}
    }
    if(!units){try{units=await (await fetch('units.json')).json()}catch(e){units={}}}
    $('pickmsg').textContent=acct&&acct.offline?'The member service did not answer. Check your signal and try again.':'';
    paintPick();
  };
  $('st').onchange=fillUnits;$('sp').onchange=fillUnits;
  $('useunit').onclick=chooseUnit;
  $('pickback').onclick=()=>show('home');
  $('readyback').onclick=()=>show('pick');
  $('dosave').onclick=doSave;
  $('openit').onclick=()=>current&&openMap(current.id);
  $('donehome').onclick=()=>{paintSaved();show('home')};
  $('viewback').onclick=()=>{paintSaved();show('home')};
  $('locate').onclick=locate;
  $('fitunit').onclick=()=>{if(!map||!current)return;const b=current.bounds;map.fitBounds(unitLayer?unitLayer.getBounds():[[b[1],b[0]],[b[3],b[2]]],{padding:[10,10]})};
  await paintSaved();
  if(Q.get('open'))openMap(Q.get('open'));
}
start();
})();
