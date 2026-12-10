// UnitIQ: stop alert emails. The link in every alert email opens this page.
// Opening the page changes nothing. Alerts turn off only when the member taps the Turn off button,
// which sends one POST. No login needed; the long code in the link is the key.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const t=new URLSearchParams(location.search).get('t')||'';
function bad(){$('uh').textContent='That link did not work';$('ut').textContent='Your alert emails were not changed.';$('uask').hidden=true;$('ubad').hidden=false}
async function start(){
  if(!/^[0-9a-f]{48}$/.test(t)){bad();return}
  let m=null;
  try{const r=await fetch(RW.API+'/api/alerts/manage?t='+t);if(r.ok)m=await r.json();else if(r.status===404){bad();return}}catch(e){m=null}
  if(m&&m.email)$('uwho').textContent='This is for '+m.email+'.';
  $('uh').textContent='Turn off alert emails?';
  $('ut').textContent='Nothing has changed yet. Tap the button to stop them.';
  $('uask').hidden=false;
  $('uoff').onclick=turnOff;
}
async function turnOff(){
  const b=$('uoff');b.disabled=true;$('ut').textContent='One moment.';
  let r=null;
  try{r=await fetch(RW.API+'/api/alerts/unsubscribe',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({t})})}catch(e){r=null}
  if(!r){b.disabled=false;$('ut').textContent='We could not reach our server. Check your signal and tap the button again.';return}
  if(!r.ok){bad();return}
  $('uh').textContent='Done. Alert emails are off.';
  $('ut').textContent='You won\'t get any more alert emails from us.';
  $('uask').hidden=true;$('udone').hidden=false;
}
start();
})();
