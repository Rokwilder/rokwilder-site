// Unit pages keep the free draw verdict words for everyone, including logged-out visitors and crawlers.
// The Full Pass box still offers exact odds, harvest success, and the full hunt list.
// Sample teasers hide exact CPW numbers unless ?preview=fullpass (or a member file) is on.
// Sample teasers do not load member/rw.js, so the catalog is read here before the Full Pass box
// is written, on sample teasers and unit pages alike, so the box matches Find Your Hunt.
(function(){
const me=document.currentScript;
const pricing=(me&&me.dataset.pricing)||'../../pricing.html';
if(window.RWGate&&RWGate.paid())return;
const teaser=!!(me&&me.dataset.mode==='teaser');

function teaserHead(){
  return [...document.querySelectorAll('h2')].find(el=>/Real CPW numbers/i.test(el.textContent))||null;
}
function hideTeaserNumbers(head){
  if(!head)return;
  head.hidden=true;
  const next=head.nextElementSibling;
  if(next&&next.classList.contains('tw')){next.hidden=true;next.style.setProperty('display','none','important')}
}
function paintTeaser(head){
  if(!head||document.getElementById('unlock'))return;
  head.insertAdjacentHTML('beforebegin', RWGate.unlock(pricing));
}
function paintHuntBox(){
  const anchor=document.querySelector('.hl')||document.querySelector('h2');
  if(anchor&&!document.getElementById('unlock'))anchor.insertAdjacentHTML('beforebegin', RWGate.unlock(pricing));
}
// Unit pages used to write the Full Pass box before the catalog was read, so it always said checkout was closed.
// Verdict grids, the lead, and the FAQ stay as written. The words on the page are free.
if(!teaser){saleReady().then(paintHuntBox).catch(paintHuntBox);return}

const head=teaserHead();
hideTeaserNumbers(head);
saleReady().then(function(){paintTeaser(head)}).catch(function(){paintTeaser(head)});

function saleReady(){
  if(window.RW&&typeof RW.loadSale==='function')return RW.loadSale().catch(function(){});
  return readCatalog().then(function(c){
    window.RW=window.RW||{};
    const f=c&&c.founding;
    if(!window.RW.saleState)window.RW.saleState={open:!!(c&&c.checkoutOpen===true),pass:false,founding:f?(f.open===true&&f.left!==0):true,catalog:c};
  });
}
function readCatalog(){
  const root=window.RW_API!=null?window.RW_API:'https://api.rokwilder.com';
  const url=root+'/api/catalog?_='+Date.now();
  const ctrl=typeof AbortController==='function'?new AbortController():null;
  const timer=ctrl?setTimeout(function(){ctrl.abort()},8000):null;
  function go(noStore){
    const opts={credentials:'omit'};
    if(noStore)opts.cache='no-store';
    if(ctrl)opts.signal=ctrl.signal;
    return fetch(url,opts).then(function(r){return r.ok?r.json():null});
  }
  return go(true).catch(function(){return go(false)}).then(function(c){
    if(timer)clearTimeout(timer);
    return c||null;
  }).catch(function(){if(timer)clearTimeout(timer);return null});
}
})();
