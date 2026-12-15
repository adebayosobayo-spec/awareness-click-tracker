'use strict';
// Click tracker for an AUTHORISED internal security-awareness test — long-running server (Render, etc.).
// Records which recipient opened a link, and when. No login page, no form, no password capture.
// Storage: a dedicated Supabase table (awareness_clicks). Node built-ins only (global fetch).

const http = require('node:http');

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const LOG_IP = process.env.LOG_IP !== 'false';
const ORG = process.env.ORG_NAME || 'your organisation';
const CONTACT = process.env.SECURITY_CONTACT || 'your Security / Legal & Compliance team';
const SB = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_KEY || '';
const TABLE = process.env.CLICKS_TABLE || 'awareness_clicks';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sbHeaders = (extra = {}) => ({ apikey: KEY, ...(KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${KEY}` }), ...extra });
const clientIp = (req) => {
  const xff = req.headers['x-forwarded-for'];
  return xff ? String(xff).split(',')[0].trim() : (req.socket && req.socket.remoteAddress) || '';
};

async function recordClick(row) {
  if (!SB || !KEY) throw new Error('Supabase is not configured');
  const r = await fetch(`${SB}/rest/v1/${TABLE}`, {
    method: 'POST',
    headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
    body: JSON.stringify(row),
  });
  if (!r.ok) throw new Error(`Supabase insert ${r.status}: ${await r.text()}`);
}

async function listClicks() {
  if (!SB || !KEY) throw new Error('Supabase is not configured');
  const r = await fetch(`${SB}/rest/v1/${TABLE}?select=token,at,ip,ua&order=at.desc&limit=5000`, { headers: sbHeaders() });
  if (!r.ok) throw new Error(`Supabase select ${r.status}: ${await r.text()}`);
  return r.json();
}

const learnPage = () => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Security awareness test</title>
<style>
:root{color-scheme:light dark}
body{margin:0;font:16px/1.6 system-ui,sans-serif;background:#f4f5f7;color:#16181d;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:24px}
@media(prefers-color-scheme:dark){body{background:#15171c;color:#e8eaed}.card{background:#1f232b!important;border-color:#333!important}}
.card{background:#fff;border:1px solid #e3e5e9;border-radius:14px;max-width:560px;padding:32px 30px;box-shadow:0 6px 30px rgba(0,0,0,.06)}
h1{font-size:24px;margin:0 0 6px}.tag{display:inline-block;background:#fde68a;color:#7c4a03;font-weight:700;font-size:13px;padding:3px 10px;border-radius:999px;margin-bottom:14px}
ul{padding-left:20px;margin:14px 0}li{margin:6px 0}.muted{color:#6b7280;font-size:14px;margin-top:18px}
</style></head><body><div class="card">
<span class="tag">SECURITY AWARENESS TEST</span>
<h1>This was a simulated phishing email.</h1>
<p>No harm done — but a real attacker's link would look exactly the same. This exercise was run by ${esc(CONTACT)} at ${esc(ORG)} to help everyone practise spotting them.</p>
<p><strong>Signs that email was not genuine:</strong></p>
<ul>
<li>It created urgency — "complete this today" to rush you.</li>
<li>It dangled a reward (a bonus) to get a click.</li>
<li>It asked you to "confirm details" through a link rather than a system you already use.</li>
<li>The link did not go to a normal company address.</li>
</ul>
<p><strong>What to do next time:</strong> don't click. Report it to ${esc(CONTACT)}, and open any real tool from your bookmarks or the official site, never from an email link.</p>
<p class="muted">You did not need to enter anything here, and nothing you typed was collected — this page only recorded that the link was opened, for the awareness report.</p>
</div></body></html>`;

function dashboardHtml(clicks) {
  const byToken = new Map();
  for (const c of clicks) {
    const t = byToken.get(c.token) || { token: c.token, count: 0, first: c.at, last: c.at, ips: new Set() };
    t.count++; if (c.at < t.first) t.first = c.at; if (c.at > t.last) t.last = c.at;
    if (c.ip) t.ips.add(c.ip);
    byToken.set(c.token, t);
  }
  const rows = [...byToken.values()].sort((a, b) => String(b.last).localeCompare(String(a.last)));
  const body = rows.map((r) => `<tr><td>${esc(r.token)}</td><td>${r.count}</td><td>${esc(r.first)}</td><td>${esc(r.last)}</td><td>${esc([...r.ips].join(', '))}</td></tr>`).join('') ||
    '<tr><td colspan="5" style="text-align:center;color:#6b7280;padding:20px">No clicks recorded yet.</td></tr>';
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Click report</title><style>
body{font:15px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f4f5f7;color:#16181d}
h1{font-size:22px}.sum{color:#6b7280;margin-bottom:16px}
table{border-collapse:collapse;width:100%;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,.05)}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #eceef1;font-variant-numeric:tabular-nums}
th{background:#fafbfc;font-size:13px;text-transform:uppercase;letter-spacing:.03em;color:#6b7280}
a{color:#2563eb}
</style></head><body>
<h1>Awareness test — click report</h1>
<p class="sum">${rows.length} recipient(s) clicked · ${clicks.length} total open(s) · <a href="/export.csv?key=${encodeURIComponent(ADMIN_KEY)}">Download CSV</a></p>
<table><thead><tr><th>Recipient</th><th>Opens</th><th>First opened</th><th>Last opened</th><th>IP</th></tr></thead>
<tbody>${body}</tbody></table></body></html>`;
}

const send = (res, status, type, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', ...headers });
  res.end(body);
};

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const p = u.pathname;

  if (p === '/health') return send(res, 200, 'application/json', JSON.stringify({ ok: true }));
  if (p === '/' || p === '/learn') return send(res, 200, 'text/html; charset=utf-8', learnPage());

  if (p.startsWith('/c/')) {
    const token = decodeURIComponent(p.slice(3));
    if (token && token.length <= 200) {
      const row = { token, ua: String(req.headers['user-agent'] || '').slice(0, 300) };
      if (LOG_IP) row.ip = clientIp(req);
      try { await recordClick(row); } catch (e) { console.error('record failed:', e.message); }
    }
    return send(res, 302, 'text/html', 'Redirecting', { Location: '/learn' });
  }

  if (p === '/dashboard' || p === '/export.csv') {
    if (!ADMIN_KEY || u.searchParams.get('key') !== ADMIN_KEY) {
      return send(res, 401, 'text/plain', 'Unauthorised. Open /dashboard?key=YOUR_ADMIN_KEY');
    }
    let clicks;
    try { clicks = await listClicks(); }
    catch (e) { return send(res, 500, 'text/plain', 'Storage error: ' + e.message); }
    if (p === '/export.csv') {
      const lines = ['token,at,ip,ua'];
      for (const c of clicks) lines.push([c.token, c.at, c.ip || '', c.ua || ''].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','));
      return send(res, 200, 'text/csv; charset=utf-8', lines.join('\n'), { 'Content-Disposition': 'attachment; filename="clicks.csv"' });
    }
    return send(res, 200, 'text/html; charset=utf-8', dashboardHtml(clicks));
  }

  return send(res, 404, 'text/plain', 'Not found');
});

server.listen(PORT, () => console.log(`Click tracker listening on :${PORT}`));
