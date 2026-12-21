# Plan: follower counts that update themselves

Goal: the follower counts on the home page update automatically, at no cost,
with nothing to babysit. If a fetch fails, the site keeps showing the last good
number and the build still succeeds.

## What can be automated for free

| Platform  | Source                                                                 | Cost / setup                                                                                          | Automate? |
|-----------|------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|-----------|
| GitHub    | REST `GET /users/KKshitiz` → `followers`                               | Free, no key needed (the existing optional `GITHUB_TOKEN` raises the rate limit)                        | Yes       |
| YouTube   | Data API v3 `channels?part=statistics&forHandle=@KshitizKamal` → `subscriberCount` | Free API key from Google Cloud; 1 quota unit per call out of 10,000/day. YouTube rounds public counts. | Yes       |
| Instagram | Instagram API (Instagram Login) `GET /me?fields=followers_count`       | Free, but the account must be Creator or Business, plus a Meta developer app and a long-lived token that expires after 60 days unless refreshed | Yes, with a token refresh step |
| LinkedIn  | No public API for a personal profile's follower count                 | n/a                                                                                                   | No: manual |
| X         | The free API tier doesn't cover reading follower counts in practice; paid tiers cost money | n/a                                                                                    | No: manual |

### Buffer (checked 2026-12-21)

Buffer has Instagram (Professional account), Threads and X (@thekshitizkamal)
connected on the free plan. Its API does **not** return follower counts. It
does return post analytics, refreshed about once a day:

- Per post: views, reach, likes, comments, shares, saves, watch time (Reels),
  reposts and quotes (Threads), and engagement rate.
- Totals over a date range: post count, likes, comments and engagement rate.
  The free plan only allows windows that start within the last 31 days.

So Buffer can't replace the Instagram follower step above. It can power an
extra, fully automatic "last 30 days" line, for example "23 posts · 71K likes
· 1.1K comments", using one API key (repo secret `BUFFER_API_KEY`) instead of
a Meta app. The daily Action would fetch it next to the other counts.

Scraping profile pages is fragile and against the platforms' terms, so it's
left out.

## Recommended design: a daily GitHub Action writes a JSON file

1. `scripts/update-social-stats.mts` fetches GitHub, YouTube and Instagram
   counts. A platform that fails keeps its previous value.
2. It writes `content/social-stats.json`, for example
   `{ "updatedAt": "...", "instagram": 1234, "youtube": 567, "github": 89 }`.
3. `.github/workflows/social-stats.yml` runs it on a daily cron (and on manual
   dispatch). It commits the file only when a number changed, and that commit
   triggers the normal Vercel deploy.
4. `src/lib/socials.ts` merges the JSON over the hand-typed `followers`
   values, so LinkedIn and X stay manual, and a manual value works as a
   fallback or override.
5. Instagram token: the same workflow calls `refresh_access_token` about once
   a week and saves the new token back as a repo secret with `gh secret set`.
   That needs a fine-grained PAT with the "Secrets" permission, stored as a
   secret.

Why this design rather than fetching at request time (ISR):
- The site stays fully static: no API calls on page views and no keys in
  Vercel's runtime.
- Everything (fetching, the Instagram token refresh, retries) lives in one
  place, and the git history keeps a record of follower growth for free.
- GitHub Actions minutes are free for public repos and plentiful for private
  ones; this job runs for under a minute a day.

The alternative is a server fetch with `revalidate: 86400`, like the projects
page does for repo stars. It's fine for GitHub and YouTube but has nowhere to
save a refreshed Instagram token, so it would need extra storage.

## What you need to do once

1. **YouTube:** create a Google Cloud project, enable "YouTube Data API v3"
   and create an API key restricted to that API. Save it as the repo secret
   `YOUTUBE_API_KEY`.
2. **Instagram:** switch @kshitiz.kamal to a Creator account if it isn't one
   already. Create a Meta developer app with the Instagram API (Instagram
   Login) product, generate a long-lived token for your account and save it as
   the repo secret `INSTAGRAM_TOKEN`.
3. **Token refresh:** create a fine-grained GitHub PAT for this repo with
   "Secrets: read and write" and save it as `SECRETS_PAT`.
4. **LinkedIn / X:** type the numbers into `src/lib/socials.ts` whenever you
   like (optional).

## Build steps (once the secrets exist)

1. Add `content/social-stats.json` and the merge logic in `src/lib/socials.ts`.
2. Add `scripts/update-social-stats.mts` (run with `pnpm tsx`), with GitHub
   first because it needs no key.
3. Add the workflow, then run it once by hand and check the commit and deploy.
4. Add YouTube, then Instagram along with its refresh step, as each secret
   lands.
5. Optional: show a small "updated <date>" line under the socials grid.
