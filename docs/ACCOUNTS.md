# Accounts (optional sign-in)

Sign-in keeps a visitor's progress, notes, playlists and roadmap progress on their account instead of only in the browser.
It uses [Supabase](https://supabase.com) (free plan). The frontend talks to Supabase directly, so the Render backend is not involved.
If the two environment variables below are empty, the sign-in button is hidden and the site works exactly as before.

## 1. Create the table

In Supabase, open **SQL Editor** and run:

```sql
create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_data enable row level security;

create policy "read own row" on public.user_data
  for select using (auth.uid() = user_id);
create policy "insert own row" on public.user_data
  for insert with check (auth.uid() = user_id);
create policy "update own row" on public.user_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own row" on public.user_data
  for delete using (auth.uid() = user_id);
```

Row level security means each person can only read and write their own row, even though the key in the browser is public.

## 2. Allow your site URL

**Authentication → URL Configuration**
- Site URL: `https://www.geekstube.tech`
- Redirect URLs: `https://www.geekstube.tech/account` (add `http://localhost:3000/account` for local testing)

## 3. Turn on sign-in methods

**Authentication → Providers**
- **Email** is on by default (sign-in link, no password). The built-in mailer is limited to a few emails an hour, so add your own SMTP later if people use it a lot.
- **Google** and **GitHub**: create an OAuth app with each, paste the client ID and secret into Supabase, and use the callback URL Supabase shows you.

### Google One Tap

In Google Cloud Console, open the same OAuth client and add these under **Authorised JavaScript origins**:
`https://www.geekstube.tech`, `https://geekstube.tech` (add `http://localhost:3000` and `http://localhost` for local testing).
Then add `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (the Client ID, not the secret) in Vercel and redeploy.

## 4. Add the keys to Vercel

**Settings → Environment Variables** on the frontend project:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API → `anon` `public` key |

Use only the `anon` key. Never put the `service_role` key in the frontend or in this repository. Redeploy after saving.

## How it behaves

- Everything still saves to the browser first, so pages stay fast and work offline.
- After a change, the data is saved to the account a couple of seconds later.
- First sign-in on a device merges what is already on the device with what is on the account.
- Later sign-ins mirror the account, so a deletion on one device carries over to the others.
- Signing out removes the data from that device (it stays on the account).
