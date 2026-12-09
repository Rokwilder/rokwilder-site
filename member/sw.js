// UnitIQ service worker. Scope: /member/.
// 1. Keeps a copy of the offline map pages so "Maps for no signal" opens with no cell service.
// 2. Serves saved topo map tiles from this phone (saved by offline.js into the rw-tiles cache).
// 3. Shows phone alerts (push) once alerts are switched on. Nothing here sends location anywhere.
'use strict';
const SHELL='unitiq-shell-v1';
const TILES='rw-tiles-v1';
const TILE_HOST='basemap.nationalmap.gov';
const SHELL_FILES=['offline.html','offline.js','alerts.html','alerts.js','phone.css','member.css','rw.js','sample-pins.gpx','manifest.webmanifest',
  '../style.css','../find/vendor/leaflet.js','../find/vendor/leaflet.css','../find/vendor/topojson-client.min.js',
  '../img/brand/logo-gw5.svg','../img/brand/logo-gw5-compact.svg','../img/brand/icon-g1-180.png','../img/brand/icon-g1.svg','../img/brand/favicon.ico'];

self.addEventListener('install', ev=>{
  ev.waitUntil(caches.open(SHELL).then(c=>Promise.all(SHELL_FILES.map(f=>c.add(new Request(f,{cache:'reload'})).catch(()=>null)))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate', ev=>{
  ev.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('unitiq-shell-')&&k!==SHELL).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

self.addEventListener('fetch', ev=>{
  const req=ev.request;
  if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.hostname===TILE_HOST){
    // Saved tiles first. If a tile is not saved, try the network, and show nothing if there is no signal.
    ev.respondWith(caches.open(TILES).then(c=>c.match(req.url)).then(hit=>hit||fetch(req).catch(()=>new Response('',{status:504}))));
    return;
  }
  if(url.origin!==location.origin)return;
  // Member data and the API never come from the cache.
  if(url.pathname.indexOf('/api/')===0)return;
  const isShell=SHELL_FILES.some(f=>new URL(f, self.registration.scope).pathname===url.pathname)||url.pathname.indexOf('/find/vendor/images/')===0;
  if(!isShell)return;
  // Online: always get the newest file and keep a copy. No signal: use the copy.
  ev.respondWith(fetch(req).then(res=>{
    if(res&&res.ok){const copy=res.clone();caches.open(SHELL).then(c=>c.put(url.pathname, copy)).catch(()=>{})}
    return res;
  }).catch(()=>caches.open(SHELL).then(c=>c.match(url.pathname)||c.match(req,{ignoreSearch:true})).then(hit=>hit||new Response('No signal, and this page is not saved yet.',{status:503,headers:{'content-type':'text/plain'}}))));
});

// Phone alerts. The server sends {title, body, url}. Only used after the member turns alerts on.
self.addEventListener('push', ev=>{
  let d={};
  try{d=ev.data?ev.data.json():{}}catch(e){d={body:ev.data?ev.data.text():''}}
  ev.waitUntil(self.registration.showNotification(d.title||'UnitIQ', {body:d.body||'', icon:'../img/brand/icon-g1-180.png', badge:'../img/brand/icon-g1-180.png', data:{url:d.url||'app.html'}, tag:d.tag||undefined}));
});
self.addEventListener('notificationclick', ev=>{
  ev.notification.close();
  const target=new URL((ev.notification.data&&ev.notification.data.url)||'app.html', self.registration.scope).href;
  ev.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    for(const c of list){if(c.url===target&&'focus' in c)return c.focus()}
    return self.clients.openWindow(target);
  }));
});
