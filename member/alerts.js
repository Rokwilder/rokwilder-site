// UnitIQ: Alerts. Opt-in only. Nothing is turned on until the member picks it and taps Save.
// Three kinds: application deadlines, draw results posted, Field Scouting report ready.
// Two ways: phone alerts (Web Push now, Apple and Google push once the store app ships) and email.
// The server side is drafted in workers/alerts-preview and is NOT live. Until it is, picks are kept on this phone only.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
const DEMO=Q.get('demo')==='1'&&!/(^|\.)rokwilder\.com$/i.test(location.hostname);
const STATES={co:'Colorado',ut:'Utah',az:'Arizona',wy:'Wyoming',id:'Idaho',nv:'Nevada',mt:'Montana',nm:'New Mexico'};
const KEY='unitiq-alerts';
const say=(t,c)=>{const m=$('amsg');m.className='say'+(c?' '+c:'');m.textContent=t;m.focus()};
let acct=null;

function saved(){try{return JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){return null}}
function picks(){
  return {deadlines:$('a_dead').checked,results:$('a_res').checked,fieldScouting:$('a_fs').checked,
    states:[...document.querySelectorAll('[data-st]')].filter(x=>x.checked).map(x=>x.dataset.st),
    push:$('h_push').checked,email:$('h_mail').checked};
}
function paint(p){
  if(!p)return;
  $('a_dead').checked=!!p.deadlines;$('a_res').checked=!!p.results;$('a_fs').checked=!!p.fieldScouting;
  $('h_push').checked=!!p.push;$('h_mail').checked=!!p.email;
  document.querySelectorAll('[data-st]').forEach(x=>{x.checked=(p.states||[]).includes(x.dataset.st)});
}
async function stateList(){
  let dates=null;try{dates=await (await fetch('../find/dates.json')).json()}catch(e){}
  const fp=acct&&acct.fullpass&&acct.fullpass.states||[];
  $('stlist').innerHTML='<div class="stchk">'+Object.keys(STATES).map(s=>{
    const st=dates&&dates.states&&dates.states[s];
    const posted=st&&/2027/.test(st.label||'')&&!/2027[^.]*not posted|2027 dates are not|2027-28 deadlines are not/i.test(st.label||'');
    const note=st?(posted?'Some 2027 dates posted':'Waiting on 2027 dates'):'';
    const on=(fp.map(x=>String(x).toLowerCase()).includes(s))||s==='co';
    return '<label class="tgl"><input type="checkbox" data-st="'+s+'"'+(on?' checked':'')+'><span>'+STATES[s]+(note?'<span class="stnote">'+note+'</span>':'')+'</span></label>';
  }).join('')+'</div>';
}
function b64u(s){const p='='.repeat((4-s.length%4)%4);const b=atob((s+p).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))}
async function phoneOk(){
  // Ask the phone for permission only when the member taps Save with "On my phone" checked.
  if(!('Notification' in window)||!('serviceWorker' in navigator))return {ok:false,why:'This phone or browser can\'t show alerts here. Email alerts still work.'};
  let perm=Notification.permission;
  if(perm==='default')perm=await Notification.requestPermission();
  if(perm!=='granted')return {ok:false,why:'Phone alerts are blocked for UnitIQ. To turn them on, allow notifications for UnitIQ in your phone\'s Settings.'};
  const reg=await navigator.serviceWorker.register('sw.js',{scope:'./'});await navigator.serviceWorker.ready;
  const key=window.RW_VAPID||'';
  if(!key)return {ok:true,sub:null};
  const sub=(await reg.pushManager.getSubscription())||(await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:b64u(key)}));
  return {ok:true,sub:sub.toJSON()};
}
async function save(ev){
  ev.preventDefault();
  const p=picks();
  if(!p.deadlines&&!p.results&&!p.fieldScouting){say('Pick at least one alert, or tap Turn off all alerts.','err');return}
  if((p.deadlines||p.results)&&!p.states.length){say('Pick at least one state for deadlines and draw results.','err');return}
  if(!p.push&&!p.email){say('Pick how we should tell you: on your phone, by email, or both.','err');return}
  $('asave').disabled=true;
  let phone={ok:true,sub:null};
  if(p.push&&!DEMO){try{phone=await phoneOk()}catch(e){phone={ok:false,why:'Phone alerts did not turn on. Try again, or use email.'}}}
  localStorage.setItem(KEY,JSON.stringify(Object.assign({},p,{savedAt:Date.now()})));
  let server=false;
  if(!DEMO){try{const r=await RW.api('/api/alerts/prefs',Object.assign({},p,{subscription:phone.sub||null}));server=!!(r&&r.ok)}catch(e){server=false}}
  $('asave').disabled=false;
  if(!phone.ok){say(phone.why+(p.email?' Your email alerts are saved.':''),'err');return}
  say(server?'Saved. You\'ll get the alerts you picked.':'Saved on this phone. Alerts are not switched on yet, so nothing will be sent until they are.','ok');
}
async function off(){
  localStorage.removeItem(KEY);
  try{const reg=await navigator.serviceWorker.getRegistration('./');const s=reg&&await reg.pushManager.getSubscription();if(s)await s.unsubscribe()}catch(e){}
  if(!DEMO){try{await RW.api('/api/alerts/prefs',{off:true})}catch(e){}}
  $('a_dead').checked=$('a_res').checked=$('a_fs').checked=false;
  say('All alerts are off. We won\'t send you any.','ok');
}
async function start(){
  if(DEMO){$('demo').hidden=false;acct={loggedIn:true,email:'you@example.com',fullpass:{active:true,states:['co','ut']}}}
  else{try{acct=await RW.account()}catch(e){acct=null}}
  if(!acct||!acct.loggedIn){$('needlogin').hidden=false;if(acct&&acct.offline)$('needlogin').querySelector('p').textContent='The member service did not answer. Check your signal and try again.';return}
  $('af').hidden=false;
  $('mailto').textContent='To '+(acct.email||'the email you log in with')+'.';
  const ios=/iP(hone|ad|od)/.test(navigator.userAgent)&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches);
  $('iosnote').hidden=!ios;
  await stateList();
  paint(saved());
  $('af').addEventListener('submit',save);
  $('aoff').onclick=off;
}
start();
})();
