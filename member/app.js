// UnitIQ. One state picker on this page. The hunt list, map, compare,
// season dates, exact odds, and history render here, not in a frame.
// The old frame was a fixed-height box with its own scrollbar and rounded
// corners. iPhone Safari left that box blank. These tools now sit in the page.
(function(){
'use strict';
const STATES=[
  {id:'co', name:'Colorado', file:'../find.html'},
  {id:'ut', name:'Utah', file:'../utah/find.html'},
  {id:'az', name:'Arizona', file:'../arizona/find.html'},
  {id:'wy', name:'Wyoming', file:'../wyoming/find.html'},
  {id:'id', name:'Idaho', file:'../idaho/find.html'},
  {id:'nv', name:'Nevada', file:'../nevada/find.html'},
  {id:'mt', name:'Montana', file:'../montana/find.html'},
  {id:'nm', name:'New Mexico', file:'../newmexico/find.html'},
  {id:'ne', name:'Nebraska', file:'../nebraska/find.html'}
];
const $=id=>document.getElementById(id);
const Q=new URLSearchParams(location.search);
let state=(Q.get('state')||'co').toLowerCase();
if(!STATES.some(s=>s.id===state)) state='co';
let assetBase=location.href;

function absAsset(v){
  if(typeof v!=='string'||!v)return v;
  if(/^(https?:|\/\/|data:|blob:|mailto:|#|\/)/.test(v))return v;
  if(v.charAt(0)==='?')return v;
  try{return new URL(v, assetBase).href}catch(e){return v}
}
function installBase(base){
  assetBase=base;
  const origFetch=window.fetch.bind(window);
  window.fetch=function(input, init){
    if(typeof input==='string')input=absAsset(input);
    return origFetch(input, init);
  };
  function patch(proto, prop){
    const desc=Object.getOwnPropertyDescriptor(proto, prop);
    if(!desc||!desc.set||proto['__rw_'+prop])return;
    proto['__rw_'+prop]=1;
    Object.defineProperty(proto, prop, {
      configurable:true, enumerable:desc.enumerable, get:desc.get,
      set(v){desc.set.call(this, absAsset(v))}
    });
  }
  patch(HTMLScriptElement.prototype, 'src');
  patch(HTMLLinkElement.prototype, 'href');
}
function pinState(){
  for(const name of ['pushState','replaceState']){
    const orig=history[name].bind(history);
    history[name]=function(data, title, url){
      if(typeof url==='string'&&url.charAt(0)==='?'){
        const hashAt=url.indexOf('#');
        const hash=hashAt>=0?url.slice(hashAt):'';
        const q=hashAt>=0?url.slice(1, hashAt):url.slice(1);
        const u=new URLSearchParams(q);
        u.set('state', state);
        if(!u.get('sp'))u.set('sp','elk');
        url=location.pathname+'?'+u.toString()+hash;
      }
      return orig(data, title, url);
    };
  }
}
function ensureQuery(){
  const u=new URLSearchParams(location.search);
  u.set('state', state);
  if(!u.get('sp'))u.set('sp','elk');
  if(!u.get('go'))u.set('go','1');
  const next=location.pathname+'?'+u.toString()+location.hash;
  if(next!==location.pathname+location.search+location.hash)history.replaceState(null,'',next);
}
function paint(){
  const nav=$('states');
  const now=new URLSearchParams(location.search);
  nav.innerHTML=STATES.map(s=>{
    const u=new URLSearchParams(now);
    u.set('state', s.id);
    u.delete('unit'); u.delete('h'); u.delete('k');
    if(!u.get('sp'))u.set('sp','elk');
    u.set('go','1');
    const on=s.id===state;
    return '<a href="app.html?'+u.toString()+'" data-st="'+s.id+'"'+(on?' class="on" aria-current="page"':'')+'>'+s.name+'</a>';
  }).join('');
  const sp=now.get('sp')||'elk';
  $('pkg').href='../buy.html?p=package&state='+state.toUpperCase()+'&species='+encodeURIComponent(sp);
}
function rootUrl(v, base){
  if(!v||/^(https?:|\/\/|mailto:|#)/.test(v))return v;
  if(v.charAt(0)==='?'){
    const hashAt=v.indexOf('#');
    const hash=hashAt>=0?v.slice(hashAt):'';
    const u=new URLSearchParams(hashAt>=0?v.slice(1, hashAt):v.slice(1));
    u.set('state', state);
    return location.pathname+'?'+u.toString()+hash;
  }
  const abs=new URL(v, base);
  return abs.pathname+abs.search+abs.hash;
}
function runScript(s){
  return new Promise((resolve, reject)=>{
    if(s.src&&s.src.indexOf('member/rw.js')!==-1){resolve();return}
    const el=document.createElement('script');
    s.attrs.forEach(pair=>el.setAttribute(pair[0], pair[1]));
    if(s.src){
      el.onload=()=>resolve();
      el.onerror=()=>reject(new Error('could not load '+s.src));
      el.src=s.src;
      document.body.appendChild(el);
      return;
    }
    el.textContent=s.text;
    document.body.appendChild(el);
    resolve();
  });
}
async function mount(){
  const st=STATES.find(s=>s.id===state)||STATES[0];
  const pageUrl=new URL(st.file, location.href);
  const box=$('hunt');
  installBase(pageUrl.href);
  pinState();
  let html;
  try{
    const r=await fetch(pageUrl.href,{cache:'no-store'});
    if(!r.ok)throw new Error('status '+r.status);
    html=await r.text();
  }catch(e){
    box.innerHTML='<p class="rw-calm">The hunt list did not load. Nothing was charged.</p>';
    return;
  }
  const doc=new DOMParser().parseFromString(html,'text/html');
  const main=doc.querySelector('main');
  if(!main){box.innerHTML='<p class="rw-calm">The hunt list did not load. Nothing was charged.</p>';return}
  const scripts=[...main.querySelectorAll('script')].map(s=>({
    src:s.getAttribute('src'),
    text:s.textContent,
    attrs:[...s.attributes].filter(a=>a.name!=='src').map(a=>[a.name,a.value])
  }));
  main.querySelectorAll('script, h1, nav.stp').forEach(n=>n.remove());
  main.querySelectorAll('[href],[src]').forEach(el=>{
    ['href','src'].forEach(attr=>{
      if(!el.hasAttribute(attr))return;
      el.setAttribute(attr, rootUrl(el.getAttribute(attr), pageUrl.href));
    });
  });
  box.replaceChildren();
  [...main.childNodes].forEach(n=>box.appendChild(document.importNode(n, true)));
  try{
    for(const s of scripts)await runScript(s);
  }catch(e){
    if(!box.querySelector('#out'))box.insertAdjacentHTML('beforeend','<p class="rw-calm">The hunt list did not load. Nothing was charged.</p>');
  }
  try{softenIntro(await RW.account())}catch(e){softenIntro(null)}
}
// The state finder pages (shared with the website) say "The full list is the Research Pass." in their free intro.
// Inside the UnitIQ app shell only, say it neutrally. The website pages keep their own wording.
function softenIntro(a){
  const loggedIn=!!(a&&a.loggedIn);
  document.querySelectorAll('#hunt .rw-free-intro').forEach(p=>{
    if(p.getAttribute('data-soft'))return;
    const w=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
    let n;
    while((n=w.nextNode())){
      if(n.nodeValue.indexOf('The full list is the Research Pass.')===-1)continue;
      n.nodeValue=n.nodeValue
        .replace('Free shows how it works:','This free look shows how it works:')
        .replace('The full list is the Research Pass.',loggedIn?'Your account does not include the full list for this state.':'Log in to see if your account has the full list.');
    }
    p.setAttribute('data-soft','1');
  });
}
async function who(){
  const el=$('who');
  let a=null;
  try{a=await RW.account()}catch(e){a=null}
  if(!a||a.offline){el.textContent='The member service did not answer. The list below is the public file. Nothing was charged.';return}
  const eight=['co','ut','az','wy','id','nv','mt','nm','ne'];
  const covered=eight.filter(s=>RW.hasFullPass(a,s));
  if(covered.length===9){el.textContent='Your Research Pass is active. You get the full hunt list and exact odds for 9 states across the West and Plains.';return}
  if(covered.length){el.textContent='Your Research Pass is active. You get the full hunt list for the states on your account.';return}
  if(a.loggedIn){el.textContent='You are logged in. This state is the free look: a count and sample units. Your account does not include the full list for this state.';return}
  el.textContent='You are not logged in. This is the free look: a count and sample units. Log in to see what your account includes.';
}
ensureQuery();
paint();
mount();
who();
wireDelete();

// Delete my account: a warning step, then "Are you sure?", then POST /api/account/delete on rokwilder-api.
// The API cancels any Research Pass right away, deletes the account and signs the member out.
// If the API can't be reached or says no, the member gets an email button instead.
function wireDelete(){
  const open=$('delacct'), intro=$('delintro'), warn=$('delwarnbox'), back=$('delback'), next=$('delnext');
  const box=$('delconfirm'), no=$('delno'), yes=$('delyes'), msg=$('delmsg'), mailp=$('delmailp'), mail=$('delmail');
  if(!open||!warn||!back||!next||!box||!yes||!no||!msg)return;
  // The account box (with Delete my account) only shows to a logged-in member, low on the page.
  const sect=$('acct');
  if(sect&&window.RW&&RW.account)RW.account().then(a=>{sect.hidden=!(a&&a.loggedIn)}).catch(()=>{sect.hidden=true});
  const LOCAL_KEYS=['rw_hunt_picks','rw_draw_span','rw_fp_pass'];
  function say(text, cls){msg.className='say'+(cls?' '+cls:'');msg.textContent=text||''}
  function show(step){
    if(intro)intro.hidden=step!=='start';
    open.hidden=step!=='start';
    open.setAttribute('aria-expanded', step==='start'?'false':'true');
    warn.hidden=step!=='warn';
    box.hidden=step!=='sure';
    const focusEl=step==='warn'?$('delwarn-h'):step==='sure'?$('delsure-h'):step==='start'?open:null;
    if(focusEl){try{focusEl.focus({preventScroll:true})}catch(e){} (step==='start'?open:focusEl.parentNode).scrollIntoView({block:'start',behavior:'smooth'})}
  }
  function mailFallback(email){
    if(!mailp||!mail)return;
    const subject=encodeURIComponent('Account deletion request');
    const body=encodeURIComponent('Please delete my UnitIQ account'+(email?' for '+email:'')+'.\n\nOrder and payment records can be kept as long as the law requires.');
    mail.href='mailto:support@rokwilder.com?subject='+subject+'&body='+body;
    mailp.hidden=false;
  }
  open.onclick=async()=>{
    say('');
    if(mailp)mailp.hidden=true;
    let a=null;
    try{a=await RW.account()}catch(e){a=null}
    if(a&&!a.offline&&!a.loggedIn){
      msg.className='say err';
      msg.innerHTML='You are not logged in. <a href="../login.html">Log in</a> first, then come back here to delete your account.';
      return;
    }
    show('warn');
  };
  back.onclick=()=>{say('');show('start')};
  next.onclick=()=>{say('');show('sure')};
  no.onclick=()=>{say('');show('start')};
  yes.onclick=async()=>{
    if(yes.disabled)return;
    yes.disabled=true; no.disabled=true;
    say('Deleting your account. Please wait.');
    let email='';
    try{const a=await RW.account(); if(a&&a.loggedIn&&a.email)email=String(a.email).trim()}catch(e){}
    let r=null;
    try{r=await RW.api('/api/account/delete',{confirm:'DELETE'})}catch(e){r=null}
    yes.disabled=false; no.disabled=false;
    if(r&&r.ok&&r.j&&r.j.ok){
      for(const k of LOCAL_KEYS){try{localStorage.removeItem(k)}catch(e){}}
      try{sessionStorage.removeItem('rw-buy')}catch(e){}
      document.documentElement.classList.remove('rw-pass');
      warn.hidden=true; box.hidden=true; open.hidden=true; if(intro)intro.hidden=true;
      say('Your account is deleted. You are signed out.','ok');
      try{msg.focus()}catch(e){}
      try{RW.account(true).then(()=>{who();if(RW.nav)RW.nav()})}catch(e){}
      return;
    }
    if(r&&r.status===401){
      show('start');
      msg.className='say err';
      msg.innerHTML='You are not logged in anymore. <a href="../login.html">Log in</a> again, then try once more. Nothing was deleted.';
      return;
    }
    show('start');
    say((r&&r.status!==404&&r.j&&r.j.error)||'We could not delete your account right now. Nothing was deleted. Tap the button below to email us and we will do it for you.','err');
    mailFallback(email);
  };
}
})();
