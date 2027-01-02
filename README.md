# swagged out my mind

A street-level zine for **fits, art, sound and culture** — a full-stack publishing
platform with a Pinterest-style pinboard, real accounts, file uploads and a
deliberately loud zine/poster aesthetic. Wear it. Make it. Post it.

Built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**,
**Postgres** (`pg`, with embedded PGlite for local dev) and **Vercel Blob** for
uploads. No UI framework, no stock photography — the design system and all
poster art are hand-built.

![Home page](screenshots/home-full.png)

## Features

- **Feed & explore** — a magazine-style home feed plus a masonry pinboard with
  category filters and full-text search across titles, tags and bodies.
- **Posts** — long-form Markdown prose with headings, quotes, nested and task
  lists, inline code, code blocks, rules, links and inline images, plus cover
  image, gallery (up to 6 images), audio embeds, tags, reading time and related
  posts.
- **Real accounts** — email + password signup, login with email *or* handle,
  scrypt password hashing and HMAC-signed, httpOnly session cookies.
- **Social actions** — like, save/pin and comment on any post.
- **Write page** — a proper Markdown editor with a formatting toolbar,
  `Ctrl/Cmd + B / I / K`, smart Enter that continues lists and quotes,
  Tab indentation, live preview, inline image uploads from the toolbar, and
  cover/gallery/audio uploads. Unfinished drafts autosave on-device and restore
  after a reload or browser tab discard. Publishing shows upload progress and is
  safe to retry: a draft keeps a publish key, so retrying a timed-out publish
  returns the original post instead of creating a duplicate. In local dev
  uploads are stored in `data/uploads` and served via `/api/media/[name]`; on
  Vercel the browser uploads straight to Vercel Blob (through `/api/upload`).
- **Profiles** — author bios, post counts, likes received and their published work.
- **Responsive zine UI** — acid-lime/black/orange palette, oversized display
  type, marquee ticker, sticker labels and a two-column mobile pinboard.
- **Admin desk** — a simple back office at `/admin` for admins to create
  accounts, edit profiles, reset passwords, promote/demote admins and delete
  accounts. The first admin is bootstrapped from environment variables.

## Writing & formatting

The editor and the post renderer share one forgiving Markdown dialect. Unlike
strict Markdown, quotes and lists can interrupt a paragraph without a blank
line — because that is how people actually type.

- **Headings** — `## Section` (`#`–`######`; H2/H3 in the toolbar)
- **Quote** — `> "Say it once, say it loud."`
- **Lists** — `- item` or `1. item`; press **Tab** to nest, **Enter** to
  continue, **Enter** on an empty item to exit
- **Tasks** — `- [ ] to do` / `- [x] done`
- **Emphasis** — `**bold**`, `*italic*`, `~~strike~~`, `` `inline code` ``
- **Links** — `[label](https://example.com)`
- **Images** — `![alt text](/api/media/...)`; the toolbar **Image** button
  uploads a picture and inserts it at the cursor
- **Code blocks** — fenced with three backticks
- **Divider** — `---`
- **Line breaks** — a single newline inside a paragraph (`Shift+Enter`)

Select text and use the toolbar, or type the Markdown directly. The **Preview**
tab renders the body exactly as it will appear on the published post.

## Design directions

Three standalone visual explorations of the same brand live in `public/designs/`.
They reuse the existing content but reframe it as a gallery, a photocopied zine,
or a community archive:

| Direction | Concept | Open |
| --- | --- | --- |
| **High Art** | Museum labels, plate numbers, Bodoni, acres of white space | `/designs/high-art.html` |
| **DIY** | Ransom-note type, tape, halftones, photocopier grain | `/designs/diy.html` |
| **Archival** | Catalogue cards, accession numbers, typewriter metadata | `/designs/archival.html` |

Start at **`/designs/`** for the overview. These are static HTML/CSS mockups
(no build step), with self-hosted fonts and desktop/mobile screenshots in
`screenshots/designs/`. Regenerate them with:

```bash
node scripts/design-shots.mjs
node scripts/design-previews.mjs
```

## Quick start

Requirements: **Node.js 20+** and npm.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>. The database starts empty — sign up for an
account, or set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (see below) to bootstrap an
admin and manage accounts from `/admin`.

Production build:

```bash
npm run build
npm start
```

## Admin & accounts

Set these environment variables to create the first admin automatically on
startup:

```bash
ADMIN_EMAIL=you@example.com       # creates the admin, or promotes this existing account
ADMIN_PASSWORD=a-long-password    # only used when the account is first created
ADMIN_HANDLE=admin                # optional, default derived from the email
ADMIN_NAME=Admin                  # optional
```

Once logged in, admins see an **Admin** link in the navigation and can open
`/admin` to:

- create new accounts (including other admins)
- edit names, handles, emails and bios
- reset passwords
- promote or demote admins
- delete accounts (all of their posts, comments, likes and saves are removed too)

Safety rules: you can't delete or demote your own admin account, and the last
remaining admin can't be removed.

## Data & uploads

- **Database:** in production (or whenever `DATABASE_URL` is set) the app talks
  to Postgres over `pg`. Locally with no `DATABASE_URL` it runs an embedded
  Postgres (**PGlite**) stored in `data/pgdata` (gitignored) — same SQL dialect.
  The schema is created automatically on first request; a fresh database starts
  empty. Demo content from earlier versions is removed on startup.
- **Uploads:** local dev writes to `data/uploads/` (gitignored), served at
  `/api/media/...`. When `BLOB_READ_WRITE_TOKEN` is set (on Vercel), files are
  uploaded from the browser directly to Vercel Blob via `/api/upload`.
- **Session secret:** `data/.secret` locally (generated once), or `AUTH_SECRET`.
  On Vercel `AUTH_SECRET` is required.
- **Reset the local database:** stop the server, delete `data/pgdata`, start
  again.
- **Limits:** images up to 10 MB (JPG, PNG, WEBP, GIF, AVIF); audio up to 20 MB
  (MP3, WAV, OGG, M4A, WEBM).

Environment variables (see `.env.example`):

```bash
DATABASE_URL=postgres://...      # Postgres connection string; omit locally for PGlite
AUTH_SECRET=change-me            # required on Vercel
BLOB_READ_WRITE_TOKEN=...        # enables Vercel Blob uploads (auto on Vercel)
ADMIN_EMAIL=you@example.com      # bootstraps the first admin account
ADMIN_PASSWORD=change-me         # used only when creating that admin
ADMIN_HANDLE=admin               # optional
ADMIN_NAME=Admin                 # optional
NEXT_PUBLIC_SITE_URL=https://example.com   # metadata base URL
DATA_DIR=./data                  # local only: where PGlite + uploads live
```

## Deploy on Vercel

Vercel runs the app as serverless functions, so the database and uploads live
outside the function filesystem.

1. Push this repo to GitHub, then in Vercel choose **Add New → Project** and
   import the repository (framework preset: **Next.js**; no build settings to
   change).
2. **Database:** in the Vercel Marketplace (or directly on Neon/Supabase), create
   a Postgres database and connect it to the project. That injects
   `DATABASE_URL` (or `POSTGRES_URL`) into the project's environment variables.
3. **Uploads:** in the Vercel dashboard open **Storage → Create → Blob** and
   connect the store to the project. This injects `BLOB_READ_WRITE_TOKEN`.
4. **Settings → Environment Variables:** add
   - `AUTH_SECRET` — any long random string, e.g.
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
   - `NEXT_PUBLIC_SITE_URL` — `https://<your-project>.vercel.app` (or your
     domain).
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD` — creates your admin account (or
     promotes the existing account with that email) when the app starts.
5. Deploy. The schema and admin account are set up on the first request.

Notes:

- **Troubleshooting:** open `/api/health` on the deployed site. It reports which
  database env vars are present (never their values), whether the database
  connection works, and what is missing. Environment variable changes only take
  effect after a redeploy.
- A fresh database starts empty. The old demo posts and accounts from earlier
  versions are deleted automatically on startup (demo authors who own real
  posts are kept). The local `data/pgdata` database is not part of the repo.
- `ADMIN_PASSWORD` is only used when the admin account is first created; reset
  it later from `/admin`. An existing account with `ADMIN_EMAIL` is simply
  promoted to admin without its password being changed.
- Both the Postgres and Blob free tiers are enough to run this project; no paid
  plan is required.

## Project structure

```
app/
  page.tsx              home feed, hero, board preview, categories
  explore/page.tsx      pinboard with filters + search
  post/[slug]/page.tsx  article, gallery, audio, comments, related posts
  profile/[handle]/     author profile and their work
  write/                publish form (auth required)
  login/ signup/        auth pages
  admin/                account management back office (admins only)
  api/                  posts, media, upload (Blob), auth, admin/users, likes, saves, comments
components/             nav, footer, cards, forms, AdminPanel, poster UI pieces
lib/
  db.ts                 schema, migrations, admin bootstrap, Postgres/PGlite driver
  admin.ts              admin auth + account validation helpers
  queries.ts            post/pin/comment/auth queries (async)
  session.ts            signed cookie sessions
  uploads.ts            validation + local file storage
  password.ts           scrypt hashing
public/seed/            original SVG poster art + demo audio loop
data/                   local PGlite database and uploads (gitignored)
```

## Dev scripts

These are development helpers, not required to run the app:

```bash
node scripts/test-flow.mjs      # end-to-end smoke test (login, post, like, save, comment)
node scripts/test-editor.mjs    # editor + renderer checks, and screenshots/editor/
node scripts/cleanup-test.mjs   # remove smoke-test posts/users/uploads
node scripts/shots.mjs          # regenerate screenshots/ with headless Chrome
```

`scripts/shots.mjs` expects Google Chrome at the default Windows path and the
dev server running on port 3000.

## Notes

- `npm audit` is clean; `overrides` pins a patched PostCSS 8.x inside Next.
- Startup housekeeping (demo cleanup + admin bootstrap) is idempotent and
  guarded by a Postgres advisory lock, so concurrent cold starts never
  duplicate or race.
- Code is TypeScript throughout; routes and pages that touch the database use
  the Node.js runtime.
