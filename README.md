# kshitizkamal.in

Personal site and blog. Next.js App Router, markdown content in the repo, and a
browser-based editor that commits posts back to GitHub.

## Getting started

```bash
pnpm install
pnpm dev
```

- Site: http://localhost:3000
- Editor: http://localhost:3000/keystatic

## Writing

Content lives in `content/` as plain markdown with YAML frontmatter:

| Folder              | What it is                         |
| ------------------- | ---------------------------------- |
| `content/blog/`     | Long-form posts (`/blogs`)         |
| `content/micro/`    | Short notes (`/micro`)             |
| `content/projects/` | Project entries (`/projects`)      |

Edit them in a text editor, or through [Keystatic](https://keystatic.com) at
`/keystatic`. Locally the editor writes straight to disk; in production it
commits to this repo through a GitHub App.

`src/lib/content.ts` reads and parses these files — it is the single place that
knows about the content directory layout.

## Projects and GitHub

Each entry in `content/projects/` may set a `repo` field (`owner/name`). At
build time `src/lib/github.ts` fetches live stars, language, and last-pushed
date, revalidating hourly.

If the GitHub API is unavailable, rate-limited, or the repo is private, the
fetch returns `null` and the page falls back to the curated content — it never
fails the build.

## Environment

Copy `.env.example` to `.env`. Everything is optional for local development:
with no `NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG` set, the editor runs in local
mode and needs no auth.

The live editor signs in through the
[KKshitiz Keystatic](https://github.com/apps/kkshitiz-keystatic) GitHub App. Its
four values (`KEYSTATIC_*` and `NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG`) go in the
Vercel environment variables, followed by a redeploy.

To create a new app, Keystatic only allows it from a dev server: run
`NEXT_PUBLIC_KEYSTATIC_GITHUB_APP_SLUG=setup pnpm dev`, open
http://127.0.0.1:3000/keystatic/setup and paste (don't type) the site address,
`https://www.kshitizkamal.in`. The values are written to `.env`. To keep the
local editor saving to disk afterwards, set the slug to `""` in `.env.local`.

`GITHUB_TOKEN` is optional and only raises the projects-page API rate limit from
60/hour to 5,000/hour.

## Analytics

PostHog records pageviews, errors and the events below once
`NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` and `NEXT_PUBLIC_POSTHOG_HOST` are set.
Without them nothing is sent. The browser talks to `/ingest`, which
`src/proxy.ts` forwards to PostHog without cookies, because the editor's GitHub
tokens live in cookies on this domain. `/keystatic` is not tracked.

| Event | When |
| --- | --- |
| `resume_opened`, `social_profile_clicked`, `social_post_clicked`, `project_link_clicked` | A link is opened; `location` says where |
| `article_read` | A post's end was reached after at least 30% of its reading time |
| `article_link_clicked` | A link in a post that leaves the site |
| `tag_filter_applied` | A tag is picked on `/micro` |
| `code_copied` | Something is copied from a code block (the text is not sent) |
| `health_section_viewed` | A `/health` section stayed mid-screen for a second |
| `body_map_part_selected`, `body_map_timeline_played`, `race_photos_opened`, `race_result_clicked` | Interactions on `/health` |
| `page_not_found` | The 404 page, with the path and referrer |

## Structure

```
src/app/(site)/      Public pages — own layout, imports globals.css
src/app/keystatic/   Editor UI, deliberately outside (site) so the
                     site stylesheet cannot bleed into it
src/app/api/         Keystatic route handler
src/components/      Shared UI
src/lib/             Content parsing, GitHub API, formatting
keystatic.config.ts  Content schema
```
