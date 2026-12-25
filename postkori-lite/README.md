# PostKori Lite

A small scheduler for a few Telegram channels, Facebook pages, YouTube channels and TikTok accounts. It needs no server of its own:
the screens are a static site (Vercel), everything else is Supabase.

- `src` - the screens (Vite, React)
- `supabase/migrations` - tables, access rules, and the cron job that runs each minute
- `supabase/functions/postkori-connect` - checks a token with the platform and saves the channel
- `supabase/functions/postkori-publish` - sends the due posts

Every database object starts with `postkori_`, so it can share a Supabase project with another app.
A brand groups one Facebook page, YouTube channel, TikTok account and Telegram channel. A post is aimed at a brand.
YouTube and TikTok use the user's own developer app, saved on the settings screen. TikTok videos arrive as
drafts, because TikTok does not approve direct posting for apps that serve their owner's accounts.
A video may be 50 MB (the limit of the free Supabase plan) and is deleted a day after it was sent.

Tokens are kept in Supabase Vault and never reach the browser. A post whose result is unknown
(timeout, cut connection) is marked as failed and is not resent on its own, so nothing is posted twice.

## Install

1. Apply the migrations in order, then deploy both functions with `verify_jwt` off (they check the caller themselves).
2. Tell cron where the publisher is:
   `select vault.create_secret('https://<project>.supabase.co/functions/v1/postkori-publish', 'postkori_publish_url');`
3. Give a user of the project access:
   `insert into postkori_members (user_id) select id from auth.users where email = '<email>';`
4. Deploy this folder to Vercel with the two variables of `.env.example`.
5. In Supabase, under Authentication > URL Configuration > Redirect URLs, add `https://<app address>/**`.
   Without it the password reset email opens the site URL of the project instead of this app.

## Run locally

`npx supabase start`, `npx supabase functions serve`, then `pnpm install --ignore-workspace` and `pnpm dev`.

The licence is the one of the repository (AGPL-3.0).
