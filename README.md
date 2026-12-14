# Click tracker (security-awareness test) — Vercel + Supabase

A tiny serverless app that records **which recipient opened a link, and when**. That is all it does.

- No login page, no form, nothing to type. It **never sees or stores a password**.
- Each person gets their own link, so you know exactly who clicked.
- Clickers land on a short "this was an awareness test" page that also teaches the warning signs.

> Use this only for a test you are authorised to run. Keep the written sign-off from your
> security lead and HR/Legal on file before you send anything.

## 1. Create the storage table (one-time)

In Supabase → your project → **SQL Editor**, paste and run this. It makes one isolated table
(`awareness_clicks`) with row-level security on and no public policies, so only the server's
secret key can read or write it. Nothing else in your database is touched.

```sql
create table if not exists public.awareness_clicks (
  id bigint generated always as identity primary key,
  token text not null,
  at timestamptz not null default now(),
  ip text,
  ua text
);
alter table public.awareness_clicks enable row level security;
create index if not exists awareness_clicks_at_idx on public.awareness_clicks (at desc);
```

To remove everything afterwards: `drop table public.awareness_clicks;`

## 2. Deploy to Vercel

1. Push this folder to a Git repo (GitHub, etc.).
2. Vercel → **Add New → Project** → import the repo. Framework preset: **Other**. No build command.
3. Add these Environment Variables, then **Deploy**:

| Variable | Value |
|---|---|
| `ADMIN_KEY` | **Required.** A long random string — you need it to open the dashboard. |
| `SUPABASE_URL` | `https://suhmuvhdffmcuvtxhkzp.supabase.co` |
| `SUPABASE_SERVICE_KEY` | **Required, secret.** Supabase → Project Settings → API → the `service_role` / secret key. It bypasses row-level security, so put it only in Vercel — never in the repo. |
| `ORG_NAME` | Shown on the landing page, e.g. `Dojah`. |
| `SECURITY_CONTACT` | Who to report phishing to, e.g. `Legal & Compliance`. |
| `LOG_IP` | `false` to not store IP addresses (see Privacy). Default stores them. |
| `CLICKS_TABLE` | Optional. Defaults to `awareness_clicks`. |

Vercel gives you a URL like `https://dojah-awareness.vercel.app`.

## 3. Use it

**Make one link per recipient.** The last part is the label shown in your report, so use something
you'll recognise (a name, staff ID, email local-part — your choice):

```
https://YOUR-APP.vercel.app/c/ada.ng
https://YOUR-APP.vercel.app/c/tunde.bello
https://YOUR-APP.vercel.app/c/rita.ok
```

Put each person's own link in the email you send them. (To make the link look less obvious, put it
behind your own corporate URL shortener — don't impersonate another company's domain.)

**Watch who clicks** at:

```
https://YOUR-APP.vercel.app/dashboard?key=YOUR_ADMIN_KEY
```

It shows each recipient, how many times they opened it, first and last time, and IP.
`Download CSV` gives you the raw log for your report.

## How it's built

- `api/index.js` — one serverless function handling every route (`/c/:token`, `/learn`,
  `/dashboard`, `/export.csv`, `/health`). Node built-ins only; no dependencies.
- `vercel.json` — routes all paths to that function.
- Storage is the Supabase table above (Vercel has no persistent disk of its own).

## Privacy / NDPA note (you're in Legal & Compliance, so you'll want this)

- A staff member's **IP address and click time are personal data** under Nigeria's NDPA. Restrict who
  can see the log, keep it only as long as the exercise needs, and delete the table afterwards.
  Set `LOG_IP=false` if you don't need IPs.
- Brief staff **afterwards** that a simulation ran and what was recorded. Most programmes also tell
  people up front that simulations happen from time to time (without saying when) — check what your
  staff handbook already commits to.

## If you'd rather use a purpose-built tool

**GoPhish** (free, open-source, self-hosted) does all of this plus the email sending and templates,
with a proper campaign dashboard — and, like this, it tracks clicks without storing passwords. It's
the standard choice for a recurring programme. This little app is just the quickest way to get click
telemetry for a one-off test.
