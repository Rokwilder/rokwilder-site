// UnitIQ alerts routes (DRAFT, not deployed). To be merged into rokwilder-api.
// handleAlerts(req, env, email, now) returns a Response for /api/alerts/* or null.
const STATES = ['co','ut','az','wy','id','nv','mt','nm'];
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json' } });

function cleanSub(s) {
  // A Web Push subscription from the phone: an https endpoint and two keys. Anything else is dropped.
  if (!s || typeof s.endpoint !== 'string' || !/^https:\/\//.test(s.endpoint) || s.endpoint.length > 600) return null;
  const k = s.keys || {};
  if (typeof k.p256dh !== 'string' || typeof k.auth !== 'string' || k.p256dh.length > 200 || k.auth.length > 100) return null;
  return JSON.stringify({ endpoint: s.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } });
}

export async function handleAlerts(req, env, email, now) {
  const p = new URL(req.url).pathname;
  if (p !== '/api/alerts/prefs') return null;
  if (!email) return json({ error: 'Please log in first.' }, 401);
  if (req.method === 'GET') {
    const r = await env.DB.prepare('SELECT * FROM alert_prefs WHERE user_email=?').bind(email).first();
    if (!r) return json({ ok: true, prefs: null });
    return json({ ok: true, prefs: { deadlines: !!r.deadlines, results: !!r.results, fieldScouting: !!r.field_scouting, states: JSON.parse(r.states || '[]'), push: !!r.by_push, email: !!r.by_email } });
  }
  if (req.method !== 'POST') return json({ error: 'not found' }, 404);
  let b = {};
  try { b = await req.json(); } catch (e) { return json({ error: 'Bad request.' }, 400); }
  if (b.off) {
    await env.DB.prepare('DELETE FROM alert_prefs WHERE user_email=?').bind(email).run();
    return json({ ok: true, off: true });
  }
  const states = Array.isArray(b.states) ? [...new Set(b.states.map(s => String(s).toLowerCase()).filter(s => STATES.includes(s)))] : [];
  const sub = b.push ? cleanSub(b.subscription) : null;
  await env.DB.prepare(`INSERT INTO alert_prefs (user_email, deadlines, results, field_scouting, states, by_push, by_email, push_sub, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(user_email) DO UPDATE SET deadlines=excluded.deadlines, results=excluded.results,
    field_scouting=excluded.field_scouting, states=excluded.states, by_push=excluded.by_push, by_email=excluded.by_email,
    push_sub=COALESCE(excluded.push_sub, alert_prefs.push_sub), updated_at=excluded.updated_at`)
    .bind(email, b.deadlines ? 1 : 0, b.results ? 1 : 0, b.fieldScouting ? 1 : 0, JSON.stringify(states), b.push ? 1 : 0, b.email ? 1 : 0, sub, now).run();
  return json({ ok: true });
}

// Daily cron (DRAFT). Builds the list of alerts due today. Sending is left to sendPush / sendEmail,
// which still need the VAPID signing (Web Push) or Apple/Google push keys, and the existing mailer.
export async function dueAlerts(env, today, deadlines, resultsPosted, readyReports) {
  // deadlines: [{state, key, label, date:'2027-04-07'}] only from dates an agency has posted.
  // resultsPosted: [{state, key, label}] marked by hand when a state posts results.
  // readyReports: [{email, key, label}] Field Scouting reports that just showed up in My Packages.
  const { results } = await env.DB.prepare('SELECT * FROM alert_prefs').all();
  const out = [];
  const days = d => Math.round((Date.parse(d + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 864e5);
  for (const r of results) {
    const st = JSON.parse(r.states || '[]');
    if (r.deadlines) for (const d of deadlines) {
      const n = days(d.date);
      if (st.includes(d.state) && (n === 7 || n === 1)) out.push({ email: r.user_email, key: d.key + ':' + n, title: n === 1 ? 'Deadline tomorrow' : 'Deadline in 7 days', body: d.label, url: 'app.html' });
    }
    if (r.results) for (const x of resultsPosted) if (st.includes(x.state)) out.push({ email: r.user_email, key: x.key, title: 'Draw results are posted', body: x.label, url: 'app.html' });
    if (r.field_scouting) for (const x of readyReports) if (x.email === r.user_email) out.push({ email: r.user_email, key: x.key, title: 'Your Field Scouting report is ready', body: x.label + '. Find it under My Packages.', url: '../account.html#packages' });
  }
  return out;
}
