// UnitIQ: Email alerts. Opt-in only. Nothing is on until the member picks it and taps Save.
// Deadline reminders and draw results emails: any logged-in account, free included.
// Field Scouting report emails: only accounts that bought Field Scouting (the server checks this too).
// Dates come from GET /api/alerts/prefs, which only lists dates a state agency has posted.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ORDER=['co','ut','az','wy','id','nv','mt','nm','ne'];
let data=null;
const longDay=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
const shortDay=iso=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'});
const addDays=(iso,n)=>{const d=new Date(iso+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function todayDenver(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Denver',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}
function say(t,c){const m=$('amsg');m.className='say'+(c?' '+c:'');m.textContent=t;if(t)m.focus()}

function paintStates(picked){
  const st=data.dates.states;
  $('stlist').innerHTML=ORDER.map(s=>{
    const x=st[s];const has=x.deadlines.some(d=>!d.needsCheck)||x.results.length;
    return '<label class="tgl"><input type="checkbox" data-st="'+s+'"'+(picked.includes(s)?' checked':'')+'><span>'+esc(x.name)+'<span class="stnote">'+(has?'Some 2027 dates posted':'Waiting on 2027 dates')+'</span></span></label>';
  }).join('');
}
function paintPosted(){
  const st=data.dates.states;
  $('checked').textContent='Last checked '+shortDay(data.dates.checked)+'.';
  $('postlist').innerHTML=ORDER.map(s=>{
    const x=st[s];
    const items=x.deadlines.map(d=>'<li><b>'+esc(d.what)+':</b> '+(d.kind==='claim'?'claim by '+esc(longDay(d.date)):'apply '+esc(d.when)+' on '+esc(longDay(d.date)))+'.'+(d.needsCheck?' <span class="pend">We are double-checking this one, so no reminder yet.</span>':'')+' <a href="'+esc(d.source)+'">Source</a></li>').join('')+
      x.results.map(r=>'<li><b>'+esc(r.what)+' results:</b> '+esc(r.expected)+'. We email you once they are up. <a href="'+esc(r.source)+'">Source</a></li>').join('');
    return '<article class="pstate"><h3>'+esc(x.name)+'</h3>'+(items?'<ul>'+items+'</ul>':'')+(x.notPosted?'<p class="fine3">'+esc(x.notPosted)+'</p>':'')+'</article>';
  }).join('');
  $('posted').hidden=false;
}
function nextReminder(p){
  if(!p.deadlines)return '';
  const today=todayDenver();let best=null;
  for(const s of p.states){for(const d of data.dates.states[s].deadlines){if(d.needsCheck)continue;
    for(const n of [7,1]){const send=addDays(d.date,-n);if(send>=today&&(!best||send<best.send))best={send,d,n}}}}
  if(!best)return 'No reminders are coming up yet for the states you picked. Once a state posts its 2027 dates, your reminders are set.';
  return 'Your next reminder: '+longDay(best.send)+', about the '+best.d.what+' ('+(best.n===7?'7 days':'the day')+' before the '+shortDay(best.d.date)+' deadline).';
}
function paintSaved(p){
  const names=p.states.map(s=>data.dates.states[s].name).join(', ');
  $('savedto').textContent='We\'ll email your alerts to '+data.email+'.';
  const li=[];
  if(p.deadlines)li.push('Deadline reminders for '+(names||'no states yet'));
  if(p.results)li.push('Draw results emails for '+(names||'no states yet'));
  if(p.fieldScouting)li.push('An email when your Field Scouting report is ready');
  $('savedlist').innerHTML=li.length?li.map(t=>'<li>'+esc(t)+'</li>').join(''):'<li>All alert emails are off.</li>';
  $('nextone').textContent=li.length?nextReminder(p):'';
  $('saved').hidden=false;$('af').hidden=true;
}
function paintForm(p){
  p=p||{deadlines:true,results:true,fieldScouting:true,states:[]};
  $('a_dead').checked=!!p.deadlines;$('a_res').checked=!!p.results;
  $('fsrow').hidden=!data.fieldScoutingBuyer;$('fsnote').hidden=!!data.fieldScoutingBuyer;
  $('a_fs').checked=!!data.fieldScoutingBuyer&&p.fieldScouting!==false;
  paintStates(p.states||[]);
  $('sendto').textContent='We\'ll send them to '+data.email+', the email you log in with.';
  $('saved').hidden=true;$('af').hidden=false;
}
async function save(ev){
  ev.preventDefault();
  const p={deadlines:$('a_dead').checked,results:$('a_res').checked,fieldScouting:!!data.fieldScoutingBuyer&&$('a_fs').checked,
    states:[...document.querySelectorAll('[data-st]')].filter(x=>x.checked).map(x=>x.dataset.st)};
  if(!p.deadlines&&!p.results&&!p.fieldScouting){say('Pick at least one kind of alert.','err');return}
  if((p.deadlines||p.results)&&!p.states.length){say('Pick at least one state for deadlines and draw results.','err');return}
  $('asave').disabled=true;say('Saving.');
  let r=null;try{r=await RW.api('/api/alerts/prefs',p)}catch(e){r=null}
  $('asave').disabled=false;
  if(!r||!r.ok||!r.j||!r.j.ok){say((r&&r.j&&r.j.error)||'That did not save. Check your signal and try again.','err');return}
  data.prefs=r.j.prefs;say('');
  paintSaved(r.j.prefs);$('saved').focus();window.scrollTo(0,0);
}
async function start(){
  let r=null;try{r=await RW.api('/api/alerts/prefs')}catch(e){r=null}
  $('aload').hidden=true;
  if(!r||r.status===401||!r.j||!r.j.ok){
    $('needlogin').hidden=false;
    if(!r||(r.status&&r.status>=500))$('needlogintxt').textContent='The member service did not answer. Check your signal and try again.';
    return;
  }
  data=r.j;
  paintPosted();
  const on=data.prefs&&(data.prefs.deadlines||data.prefs.results||data.prefs.fieldScouting);
  if(on)paintSaved(data.prefs);else paintForm(data.prefs);
  $('af').addEventListener('submit',save);
  $('editbtn').onclick=()=>{paintForm(data.prefs);window.scrollTo(0,0)};
}
start();
})();
