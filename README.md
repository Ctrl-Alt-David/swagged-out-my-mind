# swagged out my mind

A street-level zine for **fits, art, sound and culture** — a full-stack publishing
platform with a Pinterest-style pinboard, real accounts, file uploads and a
deliberately loud zine/poster aesthetic. Wear it. Make it. Post it.

Built with **Next.js 15 (App Router)**, **React 19**, **TypeScript** and
**SQLite** (`better-sqlite3`). No UI framework, no stock photography — the
design system and all seeded poster art are hand-built.

![Home page](screenshots/home-full.png)

## Features

- **Feed & explore** — a magazine-style home feed plus a masonry pinboard with
  category filters and full-text search across titles, tags and bodies.
- **Posts** — long-form Markdown prose with headings, quotes, nested and task
  lists, inline code, code blocks, rules and links, plus cover image, gallery
  (up to 6 images), audio embeds, tags, reading time and related posts.
- **Real accounts** — email + password signup, login with email *or* handle,
  scrypt password hashing and HMAC-signed, httpOnly session cookies.
- **Social actions** — like, save/pin and comment on any post.
- **Write page** — a proper Markdown editor with a formatting toolbar,
  `Ctrl/Cmd + B / I / K`, smart Enter that continues lists and quotes,
  Tab indentation, live preview, and cover/gallery/audio uploads. Original
  uploads are stored locally and streamed back through `/api/media/[name]`.
- **Profiles** — author bios, post counts, likes received and their published work.
- **Responsive zine UI** — acid-lime/black/orange palette, oversized display
  type, marquee ticker, sticker labels and a two-column mobile pinboard.
- **Demo content** — 9 posts, 3 authors and original SVG poster artwork seed
  themselves on first run.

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

Open <http://localhost:3000>.

Production build:

```bash
npm run build
npm start
```

## Demo accounts

Log in with any of these (email **or** handle works):

| Email | Handle | Password |
| --- | --- | --- |
| `nova@swagged.dev` | `@nova` | `password` |
| `dex@swagged.dev` | `@dex` | `password` |
| `silk@swagged.dev` | `@silk` | `password` |

The login screen also has a **Fill demo details** shortcut.

## Data & uploads

- SQLite database: `data/zine.db` (created and seeded on first request).
- Uploaded media: `data/uploads/` (gitignored), served at `/api/media/...`.
- Session secret: `data/.secret` (generated once), or set `AUTH_SECRET`.
- **Reset the demo:** stop the server, delete `data/zine.db`, start again.
- **Limits:** images up to 10 MB (JPG, PNG, WEBP, GIF, AVIF); audio up to 20 MB
  (MP3, WAV, OGG, M4A, WEBM).

Optional environment variables (see `.env.example`):

```bash
DATA_DIR=./data                  # where the SQLite DB + uploads live
AUTH_SECRET=change-me            # otherwise generated in $DATA_DIR/.secret
NEXT_PUBLIC_SITE_URL=https://example.com   # metadata base URL
```

## Deploy on Render

Render runs the app as a long-lived Node server with a persistent disk, so the
SQLite database and uploads work unchanged. A disk requires a paid instance
type (Starter or higher); free services have an ephemeral filesystem.

**Option A — Blueprint (quickest):**

1. Push this repo to GitHub.
2. In the Render dashboard, choose **New → Blueprint** and pick the repo.
3. Render reads `render.yaml` and creates the web service, a 1 GB disk mounted
   at `/var/data`, `DATA_DIR=/var/data`, and a generated `AUTH_SECRET`.
4. Set `NEXT_PUBLIC_SITE_URL` to your Render URL
   (`https://<service-name>.onrender.com`) when prompted, or afterwards in
   **Environment** (then redeploy).

**Option B — Manual web service:**

1. **New → Web Service**, connect the GitHub repo.
2. Runtime **Node**, build command `npm ci && npm run build`, start command
   `npm run start`. The start script listens on `PORT` on `0.0.0.0`.
3. Add a disk: mount path `/var/data`, any size.
4. Add environment variables: `DATA_DIR=/var/data`,
   `AUTH_SECRET=<random hex>`, `NEXT_PUBLIC_SITE_URL=https://<your-url>`,
   `NODE_VERSION=22.16.0`.
5. Create the service and wait for the first deploy to finish.

The database schema and demo content seed themselves on the first request.
Uploads and new accounts persist on the disk across deploys and restarts.
Note: a fresh disk starts with only the seeded content — the local
`data/zine.db` (and your local "Ego" post) is not part of the repo.

## Project structure

```
app/
  page.tsx              home feed, hero, board preview, categories
  explore/page.tsx      pinboard with filters + search
  post/[slug]/page.tsx  article, gallery, audio, comments, related posts
  profile/[handle]/     author profile and their work
  write/                publish form (auth required)
  login/ signup/        auth pages
  api/                  posts, media, auth, likes, saves, comments
components/             nav, footer, cards, forms, poster UI pieces
lib/
  db.ts                 schema, seed data, SQLite singleton
  queries.ts            post/pin/comment/auth queries
  session.ts            signed cookie sessions
  uploads.ts            validation + local file storage
  password.ts           scrypt hashing
public/seed/            original SVG poster art + demo audio loop
data/                   runtime database and uploads (gitignored)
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
- Seeding is idempotent (`INSERT OR IGNORE`), so restarting never duplicates content.
- Code is TypeScript throughout; the app uses the Node.js runtime for SQLite and
  filesystem access.
