# Click tracker (security-awareness test)

A tiny app that records **which recipient opened a link, and when**. That is all it does.

- No login page, no form, nothing to type. It **never sees or stores a password**.
- Each person gets their own link, so you know exactly who clicked.
- Clickers land on a short "this was an awareness test" page that teaches the warning signs.
- Clicks are stored in a Supabase table (`awareness_clicks`).

> Use this only for a test you are authorised to run. Keep the written sign-off from your
> security lead and HR/Legal on file before you send anything.

It can run two ways. **Render** (a normal always-on server, `server.js`) is the simplest if you
already have a Render account. A **Vercel** function (`api/index.js`) is also included.

## Step 1 — Create the table (one-time)

In your Supabase project → **SQL Editor** → **New query** → paste and **Run**:

```sql
create table if not exists public.awareness_clicks (
  id bigint generated always as identity primary key,
  token text not null,
  at timestamptz not null default now(),
  ip text, ua text
);
alter table public.awareness_clicks enable row level security;
create index if not exists awareness_clicks_at_idx on public.awareness_clicks (at desc);
```

## Step 2 — Deploy on Render

1. Render → **New → Web Service** → connect this GitHub repo (`awareness-click-tracker`).
2. Settings:
   - Runtime: **Node**
   - Build command: *(leave blank)*
   - Start command: `npm start`
3. Add Environment Variables (below), then **Create Web Service**.

| Variable | Value |
|---|---|
| `ADMIN_KEY` | **Required.** A long random string — you need it to open the dashboard. |
| `SUPABASE_URL` | Your Supabase project's **Project URL** (Settings → API). |
| `SUPABASE_SERVICE_KEY` | Your project's **service_role** / Secret key (Settings → API). Keep it secret. |
| `ORG_NAME` | Shown on the landing page, e.g. `Dojah`. |
| `SECURITY_CONTACT` | Who to report phishing to, e.g. `Legal & Compliance`. |
| `LOG_IP` | `false` to not store IP addresses (see Privacy). Default stores them. |

Render gives you a URL like `https://dojah-awareness.onrender.com`.

> Render's free plan sleeps when idle, so the first click after a quiet spell takes ~30s to wake.
> The disk is not used for storage (everything is in Supabase), so that's fine.

## Step 3 — Use it

**One link per recipient** — the last part is the label shown in your report:

```
https://YOUR-APP.onrender.com/c/ada.ng
https://YOUR-APP.onrender.com/c/tunde.bello
```

**Watch who clicks:**

```
https://YOUR-APP.onrender.com/dashboard?key=YOUR_ADMIN_KEY
```

Shows each recipient, number of opens, first/last time, and IP. `Download CSV` for your report.

## Alternative: Vercel

`api/index.js` + `vercel.json` run the same thing as a Vercel function. Import the repo in Vercel,
preset **Other**, set the same environment variables, Deploy.

## Privacy / NDPA note

- Staff **IP addresses and click times are personal data** under Nigeria's NDPA. Restrict who sees the
  log, keep it only as long as the exercise needs, and drop the table afterwards
  (`drop table public.awareness_clicks;`). Set `LOG_IP=false` if you don't need IPs.
- Brief staff **afterwards** that a simulation ran and what was recorded.

## If you'd rather use a purpose-built tool

**GoPhish** (free, open-source, self-hosted) does all of this plus email sending and templates, with a
proper campaign dashboard, and also tracks clicks without storing passwords. It's the standard choice
for a recurring programme.
