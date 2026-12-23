/* UnitIQ app mode, version 2.2 (v1.1 polish preview Dec 17 2026). Runs only inside the UnitIQ iPhone and Android apps.
   The apps inject it at document start. The website also loads it (member/rw.js) when the browser name has "UnitIQApp/",
   so live app installs automatically upgrade to 2.2 without waiting for a store rebuild. In a normal browser it does nothing.
   1. App look: no website top nav or footer, a small UnitIQ bar on top, a big 5-tab bottom bar
      (Find Hunt, Planner, Maps, Scouting, Account), and a big Log in button when logged out.
   2. Info-only Scouting tab: Scouting Packages and Field Scouting info pages (no prices, no buy buttons, no external checkout links).
   3. Owned packages under Account: clean My Packages cards with plain-English open buttons + Offline Maps shortcut,
      and a helpful info-only empty state when a member has no packages yet.
   4. No buying inside the app: sales pages go to the app home, buy links, prices and Research Pass sales text are hidden.
   5. Phone GPS for the blue dot. 6. GPX, KML, PDF and calendar files go to the share sheet.
   7. Remembers the last login email on the phone. 8. Push hook for later (off). */
(function unitiqAppMode() {
  'use strict';
  if (window.__unitiqAppMode === '2.2') return;
  if (!document.documentElement) {
    var mo = new MutationObserver(function () { if (document.documentElement) { mo.disconnect(); unitiqAppMode(); } });
    mo.observe(document, { childList: true });
    return;
  }
  var host = location.hostname;
  if (!/(^|\.)rokwilder\.com$/.test(host)) return;
  var oldRan = !!window.__unitiqAppMode; // an older app build (1.0 or 2.0) already ran on this page
  window.__unitiqAppMode = '2.2';
  var root = document.documentElement;
  root.classList.add('rw-native', 'rw-app2');

  function cap() { return window.Capacitor || null; }
  function plug(n) { var c = cap(); return c && c.Plugins ? c.Plugins[n] : null; }
  function platform() { var c = cap(); try { return c && c.getPlatform ? c.getPlatform() : 'native'; } catch (e) { return 'native'; } }

  var HOME = '/member/app.html';
  var PATH = location.pathname.toLowerCase();
  var DELVIEW = /[?&]uqdel=1(&|$)/.test(location.search); // Account tab > Delete my account
  // Pages that sell things, or that only advertise the app. Inside the app they go straight to the app home.
  var SALES_PAGE = /^\/(index\.html|pricing\.html|buy\.html|packages\.html|field-scouting\.html|plan\.html|unitiq\.html|samples\.html)?$/i;
  var INFO_PAGE = /^\/member\/(scouting-packages|field-scouting)\.html$/i;
  var BLOCK_HOST = /(^|\.)(checkout|billing|buy)\.stripe\.com$/i;
  var LEGAL = /^\/(terms|privacy|refund)\.html$/i;
  if (SALES_PAGE.test(PATH)) { location.replace(HOME); return; }

  // ---------- 1. Look: CSS before the page paints ----------
  var css = [
    // hide buy pieces
    '.rw-native .rw-cart,.rw-native .rw-fp-cta,.rw-native .renew,.rw-native .fpp,.rw-native .price,.rw-native [data-rw-sale],',
    '.rw-native #getapp,.rw-native #bill,.rw-native #pkg,.rw-native .appbar,',
    '.rw-native a[href*="pricing.html"],.rw-native a[href*="buy.html"],.rw-native a[href*="packages.html"]:not([href*="scouting-packages.html"]),.rw-native a[href*="plan.html"],.rw-native a[href*="samples.html"],',
    '.rw-native a[href*="checkout.stripe.com"],.rw-native a[href*="billing.stripe.com"],.rw-native a[href*="buy.stripe.com"],',
    '.rw-native [data-rw-state],.rw-native .rw-test,.rw-native .rw-hide-in-app{display:none!important}',
    // no website nav or footer, no duplicate shortcut buttons (they are tabs now), no "back to UnitIQ" lines
    '.rw-app2 body>header,.rw-app2 body>footer,.rw-app2 .apptools,.rw-app2 .backline{display:none!important}',
    '.rw-app2 body{font-size:19px;padding-top:calc(env(safe-area-inset-top) + 56px);padding-bottom:calc(env(safe-area-inset-bottom) + 90px)}',
    '.rw-app2 main{padding-top:.6rem}',
    '.rw-app2 .bigbtn,.rw-app2 .btn,.rw-app2 button{min-height:54px}',
    // top bar
    '#uq-top{position:fixed;left:0;right:0;top:0;z-index:99990;background:#141612;border-bottom:2px solid #c8792f;padding:env(safe-area-inset-top) 16px 0;height:calc(env(safe-area-inset-top) + 54px);box-sizing:border-box;display:flex;align-items:center;gap:10px;color:#efe8d8}',
    '#uq-top svg{width:34px;height:34px;flex:0 0 auto}#uq-top b{font-size:21px;letter-spacing:.02em}#uq-top span{font-size:16px;color:#b9b19e;margin-left:auto;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    // bottom 5-tab bar (fits 390px cleanly on one line per tab)
    '#uq-tabs{position:fixed;left:0;right:0;bottom:0;z-index:99990;background:#1d1f1b;border-top:1px solid #41453b;display:flex;padding-bottom:env(safe-area-inset-bottom)}',
    '#uq-tabs a{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-height:78px;color:#d9d2c1;text-decoration:none;font:700 11.5px/1.15 -apple-system,system-ui,Roboto,sans-serif;text-align:center;padding:6px 1px;white-space:nowrap}',
    '#uq-tabs a svg{width:24px;height:24px;flex:0 0 auto}#uq-tabs a[aria-current=page]{color:#e8913f;background:#262922;box-shadow:inset 0 3px 0 #e8913f}',
    // login & primary buttons
    '.uq-login{margin:14px 0 18px;padding:18px 16px;border-radius:14px;background:#262922;border:2px solid #c8792f}',
    '.uq-login h2{margin:0 0 6px;font-size:24px}.uq-login p{margin:0 0 12px;font-size:18px;line-height:1.4;color:#d9d2c1}',
    '.uq-btn{display:block;box-sizing:border-box;width:100%;text-align:center;padding:16px 14px;min-height:58px;border-radius:12px;background:#e8913f;color:#141612!important;font:800 20px/1.2 -apple-system,system-ui,Roboto,sans-serif;text-decoration:none;border:0}',
    '.uq-btn.o{background:#2a2d26;color:#efe8d8!important;border:2px solid #5a5f52;font-size:18px;font-weight:700}',
    // Account & My Packages cards
    '.uq-acct{margin-top:22px}.uq-acct h2{font-size:24px;margin:20px 0 8px}.uq-acct .uq-btn{margin:10px 0}.uq-acct p{font-size:18px}',
    '.rw-app2 .pkg{background:#262922;border:1px solid #4d5246;border-radius:14px;padding:16px;margin:12px 0}',
    '.rw-app2 .pkg h3{font-size:21px;line-height:1.25;margin:0 0 6px;color:#efe8d8}',
    '.rw-app2 .pkg .uq-pkg-meta{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 10px;font-size:15px;color:#b9b19e}',
    '.rw-app2 .pkg .bigbtn{font-size:17px;line-height:1.25;padding:14px 12px;margin-top:9px;border-radius:10px;min-height:52px;display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}',
    '.rw-app2 .pkg .bigbtn .fine2{font-size:14px;font-weight:700;color:#141612!important;opacity:.85}',
    '.rw-app2 .pkg .bigbtn.o{background:#1d1f1b;border:2px solid #5a5f52;color:#efe8d8!important}',
    '.uq-pkg-sub{margin:4px 0 10px;font-size:16px;line-height:1.45;color:#b9b19e}',
    '.uq-steps{margin:14px 0 2px;padding:14px 14px 12px;border-radius:12px;background:#1d1f1b;border:2px solid #5a5f52}',
    '.uq-steps h4{margin:0 0 8px;font-size:19px;line-height:1.25;color:#e8913f;font-weight:800}',
    '.uq-steps ol{margin:0;padding:0 0 0 30px}',
    '.uq-steps li{margin:0 0 9px;font-size:17px;line-height:1.42;color:#efe8d8;padding-left:2px}',
    '.uq-steps li:last-child{margin-bottom:0}',
    '.uq-steps li::marker{color:#e8913f;font-weight:800}',
    '.uq-steps b{color:#fff}',
    '.uq-empty-pkg{background:#23261f;border:1px solid #454a3e;border-radius:14px;padding:16px;margin:10px 0 14px}',
    '.uq-empty-pkg p{margin:0 0 10px;font-size:17px;line-height:1.48;color:#d9d2c1}',
    '.uq-empty-pkg .uq-btn{margin:9px 0 0}',
    '.rw-native .rw-app-note{margin:10px 0;padding:12px 14px;border-radius:10px;background:#2a2d26;color:#e9e4d8;border:1px solid #41453b;font-size:17px;line-height:1.4}',
    // delete view: on the home page with ?uqdel=1, show only the delete steps
    '.uq-delview main>*:not(#acct){display:none!important}.uq-delview #acct{display:block!important;margin-top:0}'
  ].join('');
  var oldSt = document.getElementById('unitiq-app-mode-2');
  if (oldSt) oldSt.remove();
  var st = document.createElement('style'); st.id = 'unitiq-app-mode-2'; st.textContent = css;
  (document.head || root).appendChild(st);

  // let the page reach under the notch so the top bar can sit there (iPhone)
  function fitViewport() {
    var m = document.querySelector('meta[name=viewport]');
    if (m && !/viewport-fit/.test(m.content)) m.content += ',viewport-fit=cover';
  }

  // ---------- tabs ----------
  var ICON = {
    find: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    maps: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
    field: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.5"/><path d="M12 8v6"/><path d="M8.5 11.5 12 9.5l3.5 2"/><path d="M12 14l-3 6.5M12 14l3 6.5"/></svg>',
    scout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><polygon points="15.5 8.5 13.4 13.4 8.5 15.5 10.6 10.6 15.5 8.5"/></svg>',
    acct: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="8.5" r="4"/><path d="M4 20.5c1.4-3.8 4.4-5.5 8-5.5s6.6 1.7 8 5.5"/></svg>'
  };
  var TABS = [
    { id: 'find', label: 'Find Hunt', href: HOME, match: /^\/member\/app\.html$|^\/find\.html$|^\/(utah|arizona|wyoming|idaho|nevada|montana|newmexico|nebraska|colorado)\//i },
    { id: 'plan', label: 'Planner', href: '/hunt-planner.html', match: /^\/hunt-planner\.html$/i },
    { id: 'maps', label: 'My Maps', href: '/member/offline.html', match: /^\/member\/offline\.html$/i },
    { id: 'scout', label: 'E-Scout', href: '/member/scouting-packages.html', match: /^\/member\/scouting-packages\.html$/i },
    { id: 'field', label: 'In-Field', href: '/member/field-scouting.html', match: /^\/member\/field-scouting\.html$/i },
    { id: 'acct', label: 'Account', href: '/account.html', match: /^\/(account|login|delete-account|privacy|terms|refund|feedback)\.html$|^\/member\/(alerts|unsubscribe)\.html$/i }
  ];
  function currentTab() {
    if (PATH === HOME && DELVIEW) return 'acct';
    for (var i = 0; i < TABS.length; i++) if (TABS[i].match.test(PATH)) return TABS[i].id;
    return '';
  }
  function topTitle(cur) {
    if (PATH === '/member/scouting-packages.html') return 'Scouting Packages';
    if (PATH === '/member/field-scouting.html') return 'Field Scouting';
    var map = { find: 'Find Your Hunt', plan: 'Planner', maps: 'Maps', scout: 'Scouting Packages', field: 'Field Scouting', acct: 'Account' };
    return map[cur] || '';
  }
  function drawChrome() {
    if (!document.body) return;
    var oldTop = document.getElementById('uq-top'); if (oldTop) oldTop.remove();
    var oldNav = document.getElementById('uq-tabs'); if (oldNav) oldNav.remove();
    var cur = currentTab();
    var top = document.createElement('div'); top.id = 'uq-top';
    top.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="9" fill="#3c5a3a"/><path d="M4 30c6-4 10-4 16 0s10 4 16 0M4 22c6-4 10-4 16 0s10 4 16 0" stroke="#6f8d5f" stroke-width="1.6" fill="none"/><circle cx="29" cy="11" r="5" fill="#e8913f"/><path d="M17 31s-7-7.5-7-12.5a7 7 0 0 1 14 0C24 23.5 17 31 17 31z" fill="#efe3c6"/><circle cx="17" cy="18.5" r="2.6" fill="#3c5a3a"/></svg><b>UnitIQ</b><span>' + topTitle(cur) + '</span>';
    var nav = document.createElement('nav'); nav.id = 'uq-tabs'; nav.setAttribute('aria-label', 'UnitIQ');
    nav.innerHTML = TABS.map(function (t) {
      return '<a href="' + t.href + '"' + (t.id === cur ? ' aria-current="page"' : '') + '>' + ICON[t.id] + '<span>' + t.label + '</span></a>';
    }).join('');
    document.body.appendChild(top); document.body.appendChild(nav);
  }

  // ---------- login state (uses the site's own RW helper, same account as the website) ----------
  var acctP = null;
  function account() {
    if (acctP) return acctP;
    acctP = new Promise(function (res) {
      var n = 0;
      (function wait() {
        if (window.RW && window.RW.account) { window.RW.account().then(res, function () { res({ loggedIn: false }); }); return; }
        if (++n > 60) { res({ loggedIn: false }); return; }
        setTimeout(wait, 100);
      })();
    });
    return acctP;
  }
  function loginHref(next) { return '/login.html?next=' + encodeURIComponent(next || HOME); }
  function loginCard(next, title) {
    var d = document.createElement('div'); d.className = 'uq-login'; d.id = 'uq-login';
    d.innerHTML = '<h2>' + (title || 'Log in to UnitIQ') + '</h2><p>Use the same email as the website. We email you a 6-digit code. No password.</p><a class="uq-btn" href="' + loginHref(next) + '">Log in</a>';
    return d;
  }
  function homeTitle() {
    // the top bar already says UnitIQ, so the home page heading says what the page is for
    if (PATH !== HOME || DELVIEW) return;
    var h1 = document.querySelector('main h1'); if (h1 && /^\s*UnitIQ\s*$/.test(h1.textContent)) h1.textContent = 'Find Your Hunt';
  }
  function homeLogin() {
    if (PATH !== HOME || DELVIEW) return;
    account().then(function (a) {
      if (a && a.loggedIn) return;
      var main = document.querySelector('main'); if (!main || document.getElementById('uq-login')) return;
      var h1 = main.querySelector('h1');
      var card = loginCard(HOME, 'Log in');
      if (h1 && h1.nextSibling) main.insertBefore(card, h1.nextSibling); else main.insertBefore(card, main.firstChild);
      var who = document.getElementById('who'); if (who) who.textContent = 'Not logged in yet. You can still look around with the free sample.';
    });
  }
  function plannerLogin() {
    if (PATH !== '/hunt-planner.html') return;
    account().then(function (a) {
      var main = document.querySelector('main'); if (!main || document.getElementById('uq-login')) return;
      var h1 = main.querySelector('h1');
      if (!a || !a.loggedIn) {
        var card = loginCard('/hunt-planner.html', 'Log in to use the Planner');
        main.insertBefore(card, h1 ? h1.nextSibling : main.firstChild);
        return;
      }
      setTimeout(function () {
        var t = document.getElementById('rwtools');
        if (t && t.offsetHeight > 40) return;
        var p = document.createElement('p'); p.className = 'rw-app-note'; p.id = 'uq-login';
        p.textContent = 'The Planner opens for members. Your Account tab shows what your account has.';
        main.insertBefore(p, h1 ? h1.nextSibling : main.firstChild);
      }, 1800);
    });
  }
  function footLinks() {
    return '<h2>Help</h2><p><a href="mailto:support@rokwilder.com">support@rokwilder.com</a></p>' +
      '<a class="uq-btn o" href="/privacy.html">Privacy</a><a class="uq-btn o" href="/terms.html">Terms</a>';
  }
  function friendlyFileLabel(href, origText) {
    var u; try { u = new URL(href, location.href); } catch (e) { u = null; }
    var fname = (u && u.searchParams.get('f')) || origText || '';
    var sizeMatch = origText.match(/\([^)]+\)/);
    var sizeHtml = sizeMatch ? ' <span class="fine2">' + sizeMatch[0] + '</span>' : '';
    if (/\.pdf$/i.test(fname)) return 'Open Scouting Plan (PDF)' + sizeHtml;
    if (/\.gpx$/i.test(fname)) return 'Save pins to Files for your mapping app (GPX)' + sizeHtml;
    if (/\.(kml|kmz)$/i.test(fname)) return 'Map pins for computer (KML)' + sizeHtml;
    return 'Open ' + fname + sizeHtml;
  }
  function polishAccountPackages() {
    if (PATH !== '/account.html') return;
    var h2 = document.getElementById('packages');
    if (!h2 || h2.dataset.uqPolished === '1') return;
    h2.dataset.uqPolished = '1';
    var box = document.getElementById('box'); if (!box) return;
    var pkgs = box.querySelectorAll('.pkg');
    if (pkgs.length > 0) {
      var sub = document.createElement('p');
      sub.className = 'uq-pkg-sub';
      sub.textContent = 'Tap any file below to open it on your phone or send waypoints to your mapping app.';
      h2.parentNode.insertBefore(sub, h2.nextSibling);
      pkgs.forEach(function (card) {
        var links = card.querySelectorAll('a[href*="/api/packages/download"]');
        var hasMapPins = false;
        links.forEach(function (a) {
          var href = a.getAttribute('href') || '';
          if (/\.(gpx|kml|kmz)(&|$)/i.test(href)) hasMapPins = true;
          a.innerHTML = friendlyFileLabel(href, (a.textContent || '').trim());
        });
        var firstP = card.querySelector('p');
        if (firstP && /^Bought\s+/i.test(firstP.textContent || '')) {
          var meta = document.createElement('div');
          meta.className = 'uq-pkg-meta';
          var pill = links.length > 0
            ? '<span class="pill ok">Ready to open</span>'
            : '<span class="pill no">Being prepared</span>';
          meta.innerHTML = pill + '<span>' + firstP.textContent.replace(/^Bought\s+/i, 'Added ') + '</span>';
          firstP.parentNode.replaceChild(meta, firstP);
        }
        var hasGpx = false;
        links.forEach(function (a) { if (/\.gpx(&|$)/i.test(a.getAttribute('href') || '')) hasGpx = true; });
        if (hasGpx && !card.querySelector('.uq-steps')) {
          var sb = document.createElement('div');
          sb.className = 'uq-steps';
          sb.innerHTML = '<h4>How to load pins on your phone</h4><ol>' +
            '<li>Tap <b>Save pins to Files for your mapping app (GPX)</b> above.</li>' +
            '<li>In the pop-up, scroll down, tap <b>Save to Files</b>, and tap <b>Save</b>.</li>' +
            '<li>Open <b>your mapping app</b> and tap <b>My Content</b> (or <b>Import</b>).</li>' +
            '<li>Tap <b>Import</b> and pick the <b>.gpx</b> file you just saved.</li>' +
            '<li>Tap <b>Show on Map</b> to see all your pins.</li>' +
            '</ol>';
          card.appendChild(sb);
        }
        if (hasMapPins && !card.querySelector('.uq-map-shortcut')) {
          var m = document.createElement('a');
          m.className = 'bigbtn o uq-map-shortcut';
          m.href = '/member/offline.html';
          m.textContent = 'View pins on Offline Maps';
          card.appendChild(m);
        }
      });
    } else {
      // Clean empty state with info-only links (no prices, no buy buttons)
      var next = h2.nextElementSibling;
      if (next && next.tagName === 'P' && /no packages yet/i.test(next.textContent || '')) next.remove();
      var empty = document.createElement('div');
      empty.className = 'uq-empty-pkg';
      empty.innerHTML =
        '<p><b>No scouting packages on your account yet.</b></p>' +
        '<p>When you have a done-for-you scouting package or field scouting report, your written plan, maps, and waypoints show up right here so you can open them on your phone.</p>' +
        '<a class="uq-btn o" href="/member/scouting-packages.html">What comes in a Scouting Package</a>' +
        '<a class="uq-btn o" href="/member/field-scouting.html">About Field Scouting</a>';
      h2.parentNode.insertBefore(empty, h2.nextSibling);
    }
  }
  function accountExtras() {
    if (PATH === '/account.html') {
      account().then(function (a) {
        if (!a || !a.loggedIn) return;
        polishAccountPackages();
        if (document.getElementById('uq-acct')) return;
        var box = document.getElementById('box'); if (!box) return;
        var d = document.createElement('div'); d.className = 'uq-acct'; d.id = 'uq-acct';
        d.innerHTML = '<h2>Phone tools</h2><a class="uq-btn o" href="/member/alerts.html">Email alerts</a><a class="uq-btn o" href="/member/offline.html">Maps for no signal</a>' +
          footLinks() + '<h2>Delete account</h2><a class="uq-btn o" href="' + HOME + '?uqdel=1">Delete my account</a>';
        box.parentNode.insertBefore(d, box.nextSibling);
      });
    }
    if (PATH === '/login.html' && document.querySelector('main') && !document.getElementById('uq-acct')) {
      var d = document.createElement('div'); d.className = 'uq-acct'; d.id = 'uq-acct'; d.innerHTML = footLinks();
      document.querySelector('main').appendChild(d);
    }
  }
  function deleteView() {
    if (PATH !== HOME) return;
    var on = DELVIEW;
    root.classList.toggle('uq-delview', on);
    if (!on) return;
    account().then(function (a) {
      var main = document.querySelector('main'); if (!main) return;
      if (!a || !a.loggedIn) { location.replace(loginHref(HOME + '?uqdel=1')); return; }
      var s = document.getElementById('acct'); if (s) { s.hidden = false; }
      [300, 1200, 2500].forEach(function (ms) { setTimeout(function () { window.scrollTo(0, 0); }, ms); });
    });
  }

  // ---------- 2. Sweep the page for sales lines ----------
  var BUY_LINK = /(^|\/)(pricing|buy|packages|plan|samples)\.html|stripe\.com/i;
  var CTA_TEXT = /^(get the (full|research) pass|see pricing|(full|research) pass pricing|get a scouting package|unlock with (full|research) pass|package details|pricing|checkout|resume checkout|preview another package|manage billing or cancel)$/i;
  var MONEY = /\$\s?\d/;
  var MONEY_CTX = /((full|research) pass|founding|package|scouting|renew|a year|\/yr|price|pricing|sale|sold|starting at)/i;
  var SALES_TEXT = /((full|research) pass|founding hunter|founders spot|bought on rokwilder\.com|checkout is not open|not for sale here|does not charge your card|test mode|opens stripe|sending you to checkout|field scouting is done by|use the menu at the top)/i;
  var NOTE = 'Members see this part. Log in to check your account.';
  var INLINE = /^(A|B|I|EM|STRONG|SPAN|SMALL|BR|SUP|SUB|CODE|ABBR|TIME|U)$/;
  function leafy(el) { for (var i = 0; i < el.children.length; i++) { if (!INLINE.test(el.children[i].tagName)) return false; } return true; }
  function hide(el) { if (el && el.classList) el.classList.add('rw-hide-in-app'); }
  function addNote(near) {
    var box = near.closest('.lockbox,.fpbox,.gate,.card,section,div') || near.parentNode;
    if (!box || box.querySelector('.rw-app-note')) return;
    var p = document.createElement('p'); p.className = 'rw-app-note'; p.textContent = NOTE;
    near.parentNode.insertBefore(p, near);
  }
  function hideFullPassBlock() {
    // Account page: the Research Pass section (status, renewal, sales text) is hidden. My Packages stays.
    if (PATH !== '/account.html') return;
    document.querySelectorAll('#box h2').forEach(function (h) {
      if (!/full pass|research pass/i.test(h.textContent)) return;
      hide(h);
      for (var n = h.nextElementSibling; n && n.tagName !== 'H2'; n = n.nextElementSibling) hide(n);
    });
    document.querySelectorAll('#box .pkg').forEach(function (p) { p.classList.remove('rw-hide-in-app'); });
    polishAccountPackages();
  }
  function sweep(scope) {
    var s = scope && scope.querySelectorAll ? scope : document;
    var legal = LEGAL.test(PATH);
    var info = INFO_PAGE.test(PATH);
    s.querySelectorAll('a,button').forEach(function (el) {
      if (el.closest('#uq-tabs,#uq-top,.uq-login,.uq-acct,.uq-seg,.uq-empty-pkg')) return;
      var h = el.getAttribute('href') || '';
      var t = (el.textContent || '').trim().replace(/\s+/g, ' ');
      if (/(^|\/)unitiq\.html/i.test(h)) { el.setAttribute('href', HOME); return; }
      // Never hide our own app-only info pages (/member/scouting-packages.html)
      if (/^\/?member\/(scouting-packages|field-scouting)\.html/i.test(h)) return;
      var isBuy = BUY_LINK.test(h) || CTA_TEXT.test(t) || el.hasAttribute('data-rw-sale');
      if (isBuy && !el.classList.contains('rw-hide-in-app')) {
        if (/full pass|research pass/i.test(t) && !el.closest('nav,header,.nav,.rw-nav')) addNote(el);
        hide(el);
      }
    });
    if (legal || info) return;
    s.querySelectorAll('p,li,span,small,div,td,em,strong,b,h3').forEach(function (el) {
      if (!leafy(el) || el.classList.contains('rw-hide-in-app') || el.classList.contains('rw-app-note')) return;
      if (el.closest('#uq-tabs,#uq-top,.uq-login,.uq-acct,.uq-empty-pkg,.pkg')) return;
      var t = el.textContent || '';
      if (t.length > 400) return;
      if ((MONEY.test(t) && MONEY_CTX.test(t)) || SALES_TEXT.test(t)) hide(el);
    });
    hideFullPassBlock();
    // any other line that still says Research Pass or Founding Hunter
    var w = document.createTreeWalker(s === document ? document.body : s, NodeFilter.SHOW_TEXT, null), n, hits = [];
    while ((n = w.nextNode())) { if (/full pass|research pass|founding hunter/i.test(n.nodeValue)) hits.push(n); }
    hits.forEach(function (tn) {
      var el = tn.parentElement; if (!el || el.closest('#uq-tabs,#uq-top,.uq-login,.uq-acct,.uq-empty-pkg,.rw-app-note,script,style')) return;
      var box = el.closest('p,li,label,h2,h3,h4,td,button,a,small,span,div') || el;
      if ((box.textContent || '').length > 300) { var sp = document.createElement('span'); tn.parentNode.insertBefore(sp, tn); sp.appendChild(tn); box = sp; }
      hide(box);
    });
  }
  var queued = false;
  function soon() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; sweep(document); }); }

  function start() {
    fitViewport(); drawChrome(); sweep(document);
    new MutationObserver(soon).observe(document.body || root, { childList: true, subtree: true, characterData: true });
    homeTitle(); homeLogin(); plannerLogin(); accountExtras(); deleteView();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  // ---------- taps: no dead buttons ----------
  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var u; try { u = new URL(a.href, location.href); } catch (e) { return; }
    var site = /(^|\.)rokwilder\.com$/.test(u.hostname);
    // anything that would sell goes to the app home instead of bouncing
    if (BLOCK_HOST.test(u.hostname) || (site && SALES_PAGE.test(u.pathname))) {
      ev.preventDefault(); ev.stopPropagation(); if (PATH !== HOME) location.href = HOME; return;
    }
    if (oldRan) return; // version 1.0/2.0 already handles files on this page
    if (isFileLink(a, u)) { ev.preventDefault(); ev.stopPropagation(); shareFile(a, u); }
  }, true);
  // Older bundled app mode (injected by the app) still adds a text line to the share sheet.
  // Wrap the phone's Share plugin so file shares go out without that extra text.
  function stripShareText() {
    var SH = plug('Share');
    if (!SH || SH.__uqNoShareText || typeof SH.share !== 'function') return;
    var orig = SH.share;
    try {
      SH.share = function (opts) {
        if (opts && opts.files && opts.files.length && 'text' in opts) { opts = Object.assign({}, opts); delete opts.text; }
        return orig.call(SH, opts);
      };
      SH.__uqNoShareText = true;
    } catch (e) {}
  }
  stripShareText();
  [300, 1200, 3000].forEach(function (ms) { setTimeout(stripShareText, ms); });

  if (oldRan) return; // GPS, files and login email are already set up by earlier version

  // ---------- 3. Native GPS for the blue dot ----------
  function geoErr(e) { var m = String(e && e.message || e || ''); return { code: /denied|permission/i.test(m) ? 1 : (/timeout/i.test(m) ? 3 : 2), message: m, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }; }
  function wrapPos(p) { return { coords: p.coords, timestamp: p.timestamp || Date.now() }; }
  function installGeo() {
    var G = plug('Geolocation');
    if (!G || !navigator.geolocation || navigator.geolocation.__unitiq) return !!(G);
    var watches = {}, n = 0;
    var geo = navigator.geolocation;
    var shim = {
      __unitiq: true,
      getCurrentPosition: function (ok, err, o) {
        G.getCurrentPosition({ enableHighAccuracy: !(o && o.enableHighAccuracy === false), timeout: (o && o.timeout) || 20000, maximumAge: (o && o.maximumAge) || 0 })
          .then(function (p) { ok && ok(wrapPos(p)); }).catch(function (e) { err && err(geoErr(e)); });
      },
      watchPosition: function (ok, err, o) {
        var id = ++n;
        watches[id] = G.watchPosition({ enableHighAccuracy: !(o && o.enableHighAccuracy === false), timeout: (o && o.timeout) || 20000, maximumAge: (o && o.maximumAge) || 0 }, function (p, e) {
          if (e) { err && err(geoErr(e)); return; }
          if (p) ok && ok(wrapPos(p));
        });
        return id;
      },
      clearWatch: function (id) { var w = watches[id]; delete watches[id]; if (w) Promise.resolve(w).then(function (cid) { G.clearWatch({ id: cid }); }).catch(function () {}); }
    };
    try { Object.defineProperty(navigator, 'geolocation', { configurable: true, get: function () { return shim; } }); }
    catch (e) { geo.getCurrentPosition = shim.getCurrentPosition; geo.watchPosition = shim.watchPosition; geo.clearWatch = shim.clearWatch; geo.__unitiq = true; }
    return true;
  }

  // ---------- 4. GPX / KML / PDF / calendar files to the share sheet ----------
  function isFileLink(a, u) {
    if (/\/api\/packages\/download/.test(u.pathname)) return true;
    if (/\.(gpx|kml|kmz|ics|pdf)$/i.test(u.pathname)) return true;
    if (a.hasAttribute('download') && /^blob:/.test(a.href)) return true;
    return false;
  }
  function fileName(a, u) {
    var f = u.searchParams.get('f') || a.getAttribute('download') || u.pathname.split('/').pop() || 'unitiq-file';
    return f.replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 80);
  }
  function toBase64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).split(',')[1] || ''); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  function toast(msg) {
    var d = document.createElement('div'); d.className = 'rw-app-note'; d.setAttribute('role', 'status');
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom) + 100px);z-index:99999';
    d.textContent = msg; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4000);
  }
  function shareFile(a, u) {
    var FS = plug('Filesystem'), SH = plug('Share');
    if (!FS || !SH) { location.href = a.href; return; }
    var name = fileName(a, u);
    toast('Opening ' + name + '...');
    fetch(a.href, { credentials: 'include', cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('download ' + r.status); return r.blob(); })
      .then(toBase64)
      .then(function (b64) { return FS.writeFile({ path: 'shared/' + name, data: b64, directory: 'CACHE', recursive: true }); })
      .then(function (w) { return SH.share({ title: name, files: [w.uri], dialogTitle: 'Save to Files or open in your mapping app' }); })
      .catch(function (e) { if (!/cancel/i.test(String(e && e.message))) toast('That file did not open. Check your signal and try again.'); });
  }

  // ---------- 5. Remember the login email on this phone ----------
  function loginHelp() {
    var P = plug('Preferences'); if (!P || PATH !== '/login.html') return;
    var em = document.querySelector('input[type=email]'); if (!em) return;
    P.get({ key: 'lastEmail' }).then(function (r) { if (r && r.value && !em.value) em.value = r.value; }).catch(function () {});
    var save = function () { if (em.value) P.set({ key: 'lastEmail', value: em.value.trim() }); };
    var send = document.getElementById('send'); if (send) send.addEventListener('click', save, true);
    em.addEventListener('change', save);
  }

  // ---------- 6. Push hook (off in v1) ----------
  window.UnitIQNative = {
    version: '2.2',
    platform: platform,
    push: { available: false, register: function () { return Promise.resolve({ ok: false, why: 'Phone alerts come in a later version. Email alerts work now.' }); } }
  };

  function nativeReady() {
    installGeo();
    loginHelp();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    root.classList.add('rw-native-' + platform());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', nativeReady); else nativeReady();
  installGeo();
})();
