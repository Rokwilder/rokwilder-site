// Delete your UnitIQ account (Google Play account deletion page). Same steps and same API as the app:
// a warning, then "Are you sure?", then POST /api/account/delete on rokwilder-api.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const intro=$('daintro'), login=$('dalogin'), start=$('dastart'), warn=$('dawarn'), sure=$('dasure'), msg=$('damsg');
const LOCAL_KEYS=['rw_hunt_picks','rw_draw_span','rw_fp_pass'];
function say(t,c){msg.className='say'+(c?' '+c:'');msg.textContent=t||''}
function step(s){start.hidden=s!=='start';warn.hidden=s!=='warn';sure.hidden=s!=='sure';
  const f=s==='warn'?$('dawarn-h'):s==='sure'?$('dasure-h'):null;if(f){try{f.focus({preventScroll:true})}catch(e){}f.parentNode.scrollIntoView({block:'start',behavior:'smooth'})}}
async function paint(force){
  let a=null;try{a=window.RW&&RW.account?await RW.account(force):null}catch(e){a=null}
  if(a&&a.loggedIn){intro.textContent='You are logged in as '+(a.email||'your account')+'. Tap the button to start.';login.hidden=true;step('start');return}
  if(a&&!a.offline){intro.textContent='Log in first. Then this page shows a Delete my account button.';login.hidden=false;start.hidden=true;return}
  intro.textContent='We could not reach your account right now. Try again in a minute, or use the email option below.';login.hidden=true;start.hidden=true;
}
start.onclick=()=>{say('');step('warn')};
$('daback').onclick=()=>{say('');step('start')};
$('danext').onclick=()=>{say('');step('sure')};
$('dano').onclick=()=>{say('');step('start')};
$('dayes').onclick=async()=>{
  const yes=$('dayes'),no=$('dano');if(yes.disabled)return;yes.disabled=no.disabled=true;
  say('Deleting your account. Please wait.');
  let r=null;try{r=await RW.api('/api/account/delete',{confirm:'DELETE'})}catch(e){r=null}
  yes.disabled=no.disabled=false;
  if(r&&r.ok&&r.j&&r.j.ok){
    for(const k of LOCAL_KEYS){try{localStorage.removeItem(k)}catch(e){}}
    warn.hidden=sure.hidden=start.hidden=true;intro.textContent='';
    say('Your account is deleted. You are signed out.','ok');try{msg.focus()}catch(e){}
    try{RW.account(true)}catch(e){}
    return;
  }
  if(r&&r.status===401){say('You are not logged in anymore. Log in again, then try once more. Nothing was deleted.','err');login.hidden=false;step('none');return}
  step('start');
  say((r&&r.status!==404&&r.j&&r.j.error)||'We could not delete your account right now. Nothing was deleted. Use the email button below and we will do it for you.','err');
};
paint(false);
})();
