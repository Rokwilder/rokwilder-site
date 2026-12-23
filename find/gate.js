// Soft front-end gate. Member login is on this page via member/rw.js. This still hides the hunt list unless window.RW_FP is set or ?preview=fullpass is used.
// FULLPASS_GATING stays on. ?preview=fullpass, or window.RW_FP from a member data file, shows the paid list.
// The public files are still verdict bands; exact percentages need the member file.
// Buy links follow checkoutOpen: Get the Research Pass when checkout is open, and a plain See pricing link when it is closed.
(function(){
const FULLPASS_GATING=true;
const Q=new URLSearchParams(location.search);
// Hunt Planner page only: the planner is not tied to one state, so no state data file loads there and
// window.RW_FP never gets set. A logged-in member with an active Research Pass is read from the account instead.
// Everyone else (logged out, free, account service down) stays gated exactly as before.
let memberPass=false;
function member(){return memberPass}
function watchMember(){
  if(typeof document==='undefined'||!document.body||typeof document.body.getAttribute!=='function') return;
  if(document.body.getAttribute('data-page')!=='hunt-planner') return;
  if(!window.RW||!RW.account||!RW.passOn) return;
  RW.account().then(a=>{
    if(memberPass||!RW.passOn(a)) return;
    memberPass=true;
    document.dispatchEvent(new CustomEvent('rw-member-pass'));
  }).catch(function(){});
}
function advisorMode(){
  const q=new URLSearchParams(location.search).get('preview');
  if(q==='advisor') return 'member';
  if(q==='advisor-free') return 'free';
  if(window.RW_FP===true||memberPass) return 'member';
  return 'free';
}
function paid(){
  if(!FULLPASS_GATING)return true;
  return window.RW_FP===true || memberPass || Q.get('preview')==='fullpass' || Q.get('preview')==='advisor';
}
function stamp(params){
  const q=Q.get('preview');
  if(q==='advisor'||q==='advisor-free') params.set('preview', q);
  else if(q==='fullpass' || window.RW_FP===true) params.set('preview','fullpass');
  return params;
}
function sale(){return (window.RW&&window.RW.saleState)||{open:false,pass:false}}
function banner(){
  if(!(Q.get('preview')==='fullpass' && window.RW_FP!==true)) return '';
  return '<p class="note">Research Pass preview. This is the hunt list. Exact percentages are not in the public file.</p>';
}
function offerHTML(pricing, kind){
  if(window.RW_FP===true) return '';
  const open=sale().open===true;
  const href=open?pricing+'#fullpass':pricing;
  const label=open?'Get the Research Pass':'See pricing';
  const link='<a href="'+href+'">'+label+'</a>';
  if(kind==='paren') return '. '+link;
  return ' '+link;
}
function paintOffers(){
  const open=sale().open===true?'1':'0';
  document.querySelectorAll('.rw-offer').forEach(el=>{
    if(el.getAttribute('data-painted')===open) return;
    el.setAttribute('data-painted', open);
    el.innerHTML=offerHTML(el.getAttribute('data-pricing')||'pricing.html', el.getAttribute('data-kind')||'aside');
  });
}
function armOffers(){
  if(typeof document==='undefined'||typeof document.querySelectorAll!=='function') return;
  const run=()=>{
    paintOffers();
    if(window.RW&&RW.loadSale) RW.loadSale().then(paintOffers).catch(function(){});
  };
  if(typeof MutationObserver==='function'){
    const obs=new MutationObserver(run);
    ['out','detail'].forEach(id=>{
      const el=document.getElementById(id);
      if(el) obs.observe(el,{childList:true,subtree:true});
    });
  }
  run();
}
armOffers();
function founders(){
  const st=sale();
  if(typeof st.founding==='boolean') return st.founding;
  const f=st.catalog&&st.catalog.founding;
  if(f) return f.open===true&&f.left!==0;
  return true;
}
// Renewal line under a Research Pass button: the locked $19.99 line while Founding Hunter spots are open,
// the regular line once they are gone. One line only.
function renewLine(){
  return founders()
    ? 'Founding Hunter price: renews every year at $19.99, locked as long as you keep renewing. Regular price: renews every year at $29.99. You can cancel anytime from your account.'
    : 'Renews every year at the same price until you cancel. You can cancel anytime from your account.';
}
function unlock(pricing){
  if(window.RW_FP===true) return '';
  const open=sale().open===true;
  const line='Research, before the draw. The UnitIQ Research Pass covers exact draw odds, Find Your Hunt, the Hunt Planner, and the AI Hunt Advisor in 9 states across the West and Plains. No hotspot maps, glassing spots, or waypoints. Research Pass: $29.99 a year. Founding Hunter: $19.99 a year for the first 200 members, locked as long as you keep renewing.';
  // Same path as the Research Pass buttons on pricing and packages: pricing.html?buy=fullpass logs you in, then opens Stripe.
  const btn=open
    ? `<a class="btn" href="${pricing}?buy=fullpass#fullpass" data-rw-sale="fullpass">Get the Research Pass</a>`
    : `<a class="btn" href="${pricing}#fullpass">See pricing</a>`;
  const renew=open?`<p class="renew">${renewLine()}</p>`:'';
  return `<aside class="fpbox rw-fp-cta" id="unlock" aria-label="Unlock with Research Pass"><p class="fpt">Unlock with Research Pass</p><ul><li>Exact draw odds, where we have published them</li><li>Find Your Hunt, the full hunt list, in 9 states across the West and Plains</li><li>Hunt Planner and the AI Hunt Advisor</li><li>No hotspot maps, glassing spots, or waypoints</li></ul><p class="fpp">${line}</p><p>${btn}</p>${renew}</aside>`;
}
// At most n hunts from each sample unit. A hunt is shown once and counts toward the first of its sample units that still has room.
function takePerUnit(rows, unitOf, n){
  n=n==null?3:n;
  const seen={};
  const out=[];
  for(const row of rows){
    const units=[].concat(unitOf(row)||[]).map(String).filter(Boolean);
    const open=units.find(u=>(seen[u]||0)<n);
    if(!open)continue;
    seen[open]=(seen[open]||0)+1;
    out.push(row);
  }
  return out;
}
function freeShell(o){
  const n=o.count, sp=o.species;
  return (n===0?`<p class="dq" id="lt">${o.who}`:`<h2 id="lt">You could draw ${n} ${sp} hunt${n===1?'':'s'}</h2><p class="dq">${o.who}`)+` Free shows how this works: the count, plus up to 3 hunts from each sample unit. The rest of the list is the Research Pass.</p>`+
    unlock(o.pricing)+
    `<h3>Sample units <span class="samp">SAMPLE</span></h3><p class="note">${o.sampleNote}</p>`+
    (o.samplesHtml||'<p class="dq">These sample units have no matching hunts with these choices. The count above still includes every matching hunt.</p>')+
    (o.extra||'')+
    '<p class="note">Season dates, how the draw works and the checklist on this page stay free. Not a guarantee.</p>';
}
// Sticky header offset for the empty-result heading: header height plus 12px.
// Colorado, Utah and Arizona call scrollBelow from top2. The other five finders
// call scrollResult, which uses that same offset for #nomatch and #empty.
// scroll-margin covers any other scrollIntoView of those headings.
function stickyGap(){
  const h=document.querySelector('header');
  const off=(h&&getComputedStyle(h).position=='sticky')?h.offsetHeight:0;
  return off+12;
}
function syncSticky(){
  document.documentElement.style.setProperty('--rw-sticky', stickyGap()+'px');
}
function armSticky(){
  if(typeof document==='undefined'||typeof document.getElementById!=='function'||!document.head) return;
  if(document.getElementById('rw-sticky'))return;
  const s=document.createElement('style');
  s.id='rw-sticky';
  s.textContent='#nomatch,#empty{scroll-margin-top:var(--rw-sticky,160px)}';
  document.head.appendChild(s);
  syncSticky();
  addEventListener('resize', syncSticky);
  const h=document.querySelector('header');
  if(h&&window.ResizeObserver) new ResizeObserver(syncSticky).observe(h);
}
function scrollBelow(el){
  if(!el)return;
  syncSticky();
  const top=el.getBoundingClientRect().top+scrollY-stickyGap();
  scrollTo({top:Math.max(0, top), behavior:'instant'});
}
// Empty heading uses the header offset. A normal result list keeps scrollIntoView
// so #out's existing scroll-margin still applies.
function scrollResult(el){
  if(!el)return;
  if(el.id==='nomatch'||el.id==='empty'){scrollBelow(el);return}
  el.scrollIntoView({behavior:'smooth'});
}
armSticky();
window.RWGate={FULLPASS_GATING,paid,member,watchMember,stamp,banner,unlock,freeShell,takePerUnit,offerHTML,paintOffers,advisorMode,scrollBelow,scrollResult};
if(typeof document!=='undefined'&&document.readyState==='loading'&&document.addEventListener) document.addEventListener('DOMContentLoaded', watchMember);
else watchMember();
})();
