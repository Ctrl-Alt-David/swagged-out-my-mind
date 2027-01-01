import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { hashPassword } from "./password";

// Where the SQLite database and uploaded media live. On a host with a
// persistent disk (e.g. Render) point DATA_DIR at the disk mount.
export const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(process.cwd(), "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  handle TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  excerpt TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  category TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '[]',
  cover_url TEXT,
  gallery TEXT NOT NULL DEFAULT '[]',
  audio_url TEXT,
  base_likes INTEGER NOT NULL DEFAULT 0,
  base_saves INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS likes (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS saves (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_posts_category ON posts(category);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);
`;

function seed(db: Database.Database) {
  const users = [
    {
      id: "u-nova",
      handle: "nova",
      name: "Nova Ellis",
      email: "nova@swagged.dev",
      bio: "Stylist. Cut & sew. South London by way of nowhere. I put clothes on people and feelings on paper.",
      avatar: null,
    },
    {
      id: "u-dex",
      handle: "dex",
      name: "Dex Mercer",
      email: "dex@swagged.dev",
      bio: "Sound, image, concrete. Making loops on a cracked laptop. Ex-flyer boy, current menace.",
      avatar: null,
    },
    {
      id: "u-silk",
      handle: "silk",
      name: "Silk Okafor",
      email: "silk@swagged.dev",
      bio: "Painter and type nerd. Chrome, dust, and old record sleeves. I see signage the way other people see paintings.",
      avatar: null,
    },
  ];

  const posts = [
    {
      id: "p1",
      authorId: "u-nova",
      title: "The Fits That Run the Block",
      slug: "the-fits-that-run-the-block",
      category: "STYLE",
      excerpt:
        "Six people, six outfits, one postcode. A field guide to dressing like you own the pavement.",
      cover: "/seed/fits.svg",
      gallery: ["/seed/detail-1.svg", "/seed/detail-5.svg"],
      tags: ["street style", "fits", "london"],
      likes: 248,
      saves: 96,
      date: "2026-12-08T18:30:00Z",
      body: `There is a specific kind of confidence that only shows up between the bus stop and the chicken shop. It is not styled. It is assembled — half an hour before, from whatever was clean and whatever felt like armour.

That is the energy I went looking for on a cold Saturday. No mood boards. No "elevated basics." Just people who understand that a fit is a sentence, and the pavement is the page.

## Rule one: proportion is the whole argument

A cropped jacket over a long shirt. Wide trousers that swallow the shoe. A bag that hangs exactly where your hand wants to be. Nothing has to be expensive — it has to be deliberate.

> "I don't dress for the photo. I dress for the walk to the photo." — TJ, 23, Deptford

## Rule two: one loud thing

Pick a single object and let it do the shouting: a scarf, a boot, a print, a ridiculous belt. Everything else is the backing track. The mistake people make is letting five things shout at once.

## Rule three: wear it in

New clothes look like new clothes. Scuff the trainers. Wash the tee twice. Let the denim crease where your body actually bends. The fit should look like it has a history, even if the history is two weeks old.

## The six

- **Amara**: vintage leather, school trousers, loafers with no socks.
- **Kofi**: oversized rugby shirt, skate jeans, one gold earring.
- **TJ**: cargo skirt over trousers, beat-up Air Max, fingerless gloves.
- **Rae**: tabard, hoodie underneath, silver rings on every finger.
- **Miles**: football scarf, cropped puffer, muddy Sambas.
- **Nia**: slip dress over a long-sleeve tee, hiking boots, huge headphones.

The through-line isn't a brand or a silhouette. It's the refusal to look borrowed. Wear the clothes until they're yours.`,
    },
    {
      id: "p2",
      authorId: "u-dex",
      title: "Flyer Graveyard: 12 Posters That Changed My Brain",
      slug: "flyer-graveyard-12-posters",
      category: "ART",
      excerpt:
        "Twelve photocopied posters, one cracked hard drive, and the graphic design lessons I still steal today.",
      cover: "/seed/flyers.svg",
      gallery: ["/seed/detail-3.svg", "/seed/detail-6.svg"],
      tags: ["graphic design", "posters", "print"],
      likes: 431,
      saves: 212,
      date: "2026-12-06T11:05:00Z",
      body: `Before the algorithm, a flyer had one job: get you out of the house. It had to work at arm's length, in the rain, stapled to a pole next to forty other flyers. That constraint made it honest.

I spent a week digging through a hard drive of scans I collected between 2009 and 2016. Club nights, squat shows, record fairs, protests, a missing cat. The same rules kept showing up.

## 1. One idea, executed badly on purpose

The best flyers have a single visual joke or a single strong shape. A photocopied hand. A burst of halftone. Type that runs off the edge because nobody stopped it. The imperfection is the identity.

## 2. The grid is a rumour

You can feel the grid, but you are not allowed to see it. Text blocks sit slightly off. Images overlap. The date is enormous and the venue is almost hidden, because the people who needed it already knew.

> "A flyer is a poster with somewhere to be." — anonymous, written on a wall in 2012

## 3. Let the machine speak

Xerox streaks. Risograph misregistration. Toner that flakes when you fold it. Designers spend hours faking what a tired photocopier does in one pass.

## 4. Steal the structure, not the skin

The lesson is not "make it look grunge." The lesson is: decide the hierarchy, then break it in one place. Make the eye land where you want, then let it trip.

## The short list

- **Orbital, 1991**: type squeezed until it vibrates.
- **Metalheadz nights**: monochrome, severe, unmistakable.
- **Local hardcore shows**: four fonts, zero fear.
- **Record fair flyers**: pure information, beautifully cramped.
- **A missing cat poster**: the most effective layout of the decade.

Print is not dead. It is just waiting for you to put it on a wall.`,
    },
    {
      id: "p3",
      authorId: "u-dex",
      title: "3AM Loops from a Bedroom in Peckham",
      slug: "3am-loops-peckham",
      category: "SOUND",
      excerpt:
        "A bedroom, a cracked laptop, and the sound of a city refusing to sleep. Press play.",
      cover: "/seed/loops.svg",
      gallery: [],
      audio: "/seed/loop.wav",
      tags: ["music", "lofi", "production"],
      likes: 189,
      saves: 77,
      date: "2026-12-05T02:14:00Z",
      body: `The best studio I ever had was a mattress on the floor and a window that didn't close. Traffic at 3AM has a rhythm. The fridge hums in F. Someone two doors down is arguing in 6/8.

I made this loop in about forty minutes. Four bars, a filtered chord, a kick that sounds like a door closing. It is not finished. That is the point.

## Start with the room, not the beat

Most people open a DAW and reach for a drum kit. I open the window and record thirty seconds of nothing. Layer that under everything. It gives the track a floor — a sense that it exists somewhere instead of just in your headphones.

## Leave the mistakes audible

The tape stop. The click where the sample cuts. The vocal that drifts out of key for half a bar. Those are fingerprints. Perfect records sound like adverts. Broken ones sound like people.

> "Lo-fi is not a genre. It's a budget and a decision." — Dex Mercer

## A small method

- Record one sound from outside your window.
- Play one chord you can't name.
- Program a drum pattern that would make a drummer laugh.
- Mute something you love.
- Bounce it before you can ruin it.

The track below is called **Peckham 3AM**. Headphones on, lights off. Let the city finish the arrangement.`,
    },
    {
      id: "p4",
      authorId: "u-silk",
      title: "Denim Is a Language",
      slug: "denim-is-a-language",
      category: "STYLE",
      excerpt:
        "Selvedge, washes, repairs, and why the best jeans look like a diary with a leg in each page.",
      cover: "/seed/denim.svg",
      gallery: ["/seed/detail-2.svg"],
      tags: ["denim", "workwear", "style"],
      likes: 96,
      saves: 41,
      date: "2026-12-02T09:40:00Z",
      body: `Denim does not care about trends. It cares about friction. Every fade is a record of somewhere you sat, something you carried, a pocket you reached into ten thousand times.

That is why a pair of jeans can feel more personal than a tattoo. You didn't choose the marks. They happened.

## The three dialects

**Raw** is the loud one. Stiff, dark, honest, and deeply annoying for the first month. It rewards patience with fades that map your actual life.

**Washed** is the storyteller. Someone else broke it in, and now you're borrowing their history. There is no shame in it. Some of the best pairs I own came pre-beaten.

**Repaired** is the philosopher. A patch is an admission that something broke and a decision that it was worth keeping. Visible mending turns a garment into an argument against disposability.

> "You don't own a pair of jeans. You co-author them." — Silk Okafor

## How to read a pair

Look at the crotch first. Then the knees. Then the back pocket. That is the order in which a life happens. A pair that is only faded at the thigh has been worn to be seen. A pair faded everywhere has been worn to be lived in.

## The only rule

Buy the waist that fits, not the waist you want. Everything else can be hemmed, tapered, patched, or lived with. Denim forgives almost everything except denial.

Wear them until they know your name.`,
    },
    {
      id: "p5",
      authorId: "u-nova",
      title: "How to Build a Zine in One Night",
      slug: "build-a-zine-in-one-night",
      category: "CULTURE",
      excerpt:
        "No publisher, no budget, no permission. A practical guide to making something you can hold by morning.",
      cover: "/seed/zine.svg",
      gallery: ["/seed/detail-7.svg"],
      tags: ["zines", "diy", "publishing"],
      likes: 312,
      saves: 158,
      date: "2026-11-29T16:20:00Z",
      body: `A zine is the smallest possible publishing empire: paper, staples, an opinion. You do not need a grant, a designer, or a reason. You need a table and eight hours.

Here is the method I use when the idea is bigger than the deadline.

## 1. Write the spine first

Before layouts, before fonts, write one sentence that the whole zine is arguing. "The city is a runway." "Print is a public conversation." "My friends are the most interesting people alive." Everything else is evidence.

## 2. Make a flat plan

Fold four sheets in half. That is sixteen pages. Draw a box for each page and decide what lives there. Cover, statement, three features, one interview, a centre spread, a back page. Leave two pages blank. Blank pages are a design choice and a breathing room.

## 3. Collect, don't create

You probably already have the material: phone photos, screenshots, notes, voice memos transcribed badly. Print it all small. The magic of a zine is the collision — a poem next to a bus ticket next to a portrait.

## 4. One typeface, three sizes

Pick a font you like. Use it at 72pt, 12pt, and 8pt. That's it. Hierarchy does the work. If it feels too simple, it is probably working.

> "The best zine is the one that exists. The perfect one is still a folder on your desktop." — Nova Ellis

## 5. Print cheap, staple ugly

Photocopy shops. Library printers. A stapler from a drawer. Two staples on the spine, folded with a spoon. Trim the edges with a ruler and a blade if you're feeling fancy. Nobody has ever refused a zine because the margins were wrong.

## 6. Distribute before you doubt

Put ten copies in a bag. Give them to people. Leave them on trains, in record shops, on benches. A zine is not finished when it's printed. It's finished when it's found.

By morning, you'll have something better than a file: a thing with weight.`,
    },
    {
      id: "p6",
      authorId: "u-silk",
      title: "Chrome Type and Concrete Walls",
      slug: "chrome-type-concrete-walls",
      category: "ART",
      excerpt:
        "Why the best graphic design in the city is the stuff nobody framed — signs, shutters, and hand-painted shopfronts.",
      cover: "/seed/chrome.svg",
      gallery: ["/seed/detail-4.svg"],
      tags: ["typography", "signage", "graphic design"],
      likes: 274,
      saves: 133,
      date: "2026-11-25T13:15:00Z",
      body: `Walk down any high street and you are walking through an exhibition. The sign painter who did the barber's window. The kebab shop with the impossible drop shadow. The roller shutter tagged in three colours by three different hands over fifteen years.

None of it is in a design annual. All of it is better than most of what is.

## Chrome is a promise

Chrome lettering says: this business is going to make it. It is optimistic, slightly cheap, and completely sincere. The gradients are not subtle because subtlety doesn't survive a rainy Tuesday. The bevel exists to catch a light source that isn't there.

## The shutter as a canvas

A shopfront shutter is a grid with a time limit. It's down at night, up at 9. Whatever goes on it has to work in fragments — behind a parked car, under a streetlight, through a phone camera. The best tags are designed for obstruction.

> "A logo is a rumour. A sign is a fact." — Silk Okafor

## What to steal

- **The drop shadow** — outdated in studios, alive on the street.
- **The outline** — twice the legibility at half the ink.
- **The stacked word** — vertical, cramped, unmissable.
- **The wrong colour** — acid green on brown brick is a design decision.

## Look up

The next time you wait for a bus, look above the shop windows. There is a whole typographic history up there, weathering in public, unpaid, and completely unbothered by what's trending.

Take a photo. Steal a shape. Put it somewhere it doesn't belong.`,
    },
    {
      id: "p7",
      authorId: "u-dex",
      title: "Sneaker Archive: The Ugly Ones Age Best",
      slug: "sneaker-archive-ugly-ones",
      category: "STYLE",
      excerpt:
        "The silhouettes nobody wanted are the ones that end up looking like they have lived. A case for the weird pairs.",
      cover: "/seed/sneakers.svg",
      gallery: [],
      tags: ["sneakers", "archive", "fashion"],
      likes: 87,
      saves: 53,
      date: "2026-11-20T10:00:00Z",
      body: `Every era has a sneaker that everybody hates and then, five years later, everybody needs. The pattern is so reliable it should be studied.

The reason is simple: a beautiful shoe has nowhere to go. It arrives finished. The ugly shoe has room to become something. It needs a wearer with a point of view.

## Case study one: the dad shoe

Bulky, beige, aggressively sensible. When it first came back, people called it a lawnmower shoe. Then someone wore it with a suit, and the whole thing clicked. The ugliness became the joke, and the joke became the style.

## Case study two: the hiking hybrid

GORE-TEX, speed laces, a sole like a tractor tyre. Designed for mountains, worn for the 149 bus. The technical details read as honesty. Nothing is pretending to be dressy.

## Case study three: the forgotten runner

A 1998 running shoe with a colourway that looks like a melted sweet. Nobody's grail. Then a rapper wears it in a video and the price triples. The shoe didn't change. The context did.

> "The best sneaker is the one that looks like you've been somewhere in it." — Dex Mercer

## How to wear the ugly pair

- Let them be the loudest thing. Quiet everything else.
- Don't clean them. The scuffs are the collaboration.
- Wear them with something slightly wrong — a tailored trouser, a formal coat.
- Never explain them. If you have to explain, you've already lost.

The archive is not a museum. It's a rotation. Put the weird ones on.`,
    },
    {
      id: "p8",
      authorId: "u-nova",
      title: "A Playlist for the Bus at 6AM",
      slug: "playlist-for-the-bus-at-6am",
      category: "SOUND",
      excerpt:
        "Nine tracks for the hour when the city belongs to workers and insomniacs. No skips, no shuffle.",
      cover: "/seed/bus.svg",
      gallery: [],
      tags: ["playlist", "music", "city"],
      likes: 143,
      saves: 69,
      date: "2026-11-16T05:45:00Z",
      body: `The 6AM bus is a private club. Nurses coming off shift, bakers on their way in, one person asleep against the window with their mouth open. Nobody talks. Everybody is inside their own film.

This is the soundtrack for that film.

## The rules of a 6AM playlist

No bangers. No lyrics that ask you to feel something specific. Nothing that makes you miss someone you shouldn't. The music should sit beside you, not across from you.

## The nine

1. **A long ambient intro** — for the walk to the stop.
2. **A slow soul cut** — something with a bassline like a hand on your back.
3. **A dub record** — let the echo do the thinking.
4. **A jazz loop** — brushed drums, nothing resolved.
5. **A sad pop song** — one, and only one.
6. **A gospel sample** — for the light hitting the window.
7. **A track with rain in it** — because it is probably raining.
8. **A quiet rap verse** — delivered like a note passed in class.
9. **Something that fades out mid-thought** — so you arrive unfinished.

> "The city at 6AM is the only time it tells the truth." — Nova Ellis

## Press play

Make it a ritual. Same order, same window seat, same forty minutes. A playlist is a small architecture. Build one that gets you where you're going.`,
    },
    {
      id: "p9",
      authorId: "u-silk",
      title: "Skate Decks Are Just Tiny Billboards",
      slug: "skate-decks-tiny-billboards",
      category: "CULTURE",
      excerpt:
        "A deck graphic has about one second to do its job. That's the whole brief — and the whole lesson.",
      cover: "/seed/decks.svg",
      gallery: [],
      tags: ["skate", "graphics", "culture"],
      likes: 205,
      saves: 88,
      date: "2026-11-10T15:30:00Z",
      body: `A skateboard deck is a terrible canvas. It's the wrong shape, it lives under your feet, and it gets destroyed. It is also one of the most honest pieces of graphic design on earth.

Why? Because nobody is buying it to hang on a wall. They're buying it to ruin. That changes the brief completely.

## The one-second rule

You see a deck graphic for about a second: in a shop window, under someone's arm, flipping at the park. If the idea doesn't land in that second, it doesn't land. There is no room for a subtle system of secondary marks.

## Shape is the composition

The graphic has to deal with the deck's outline: the nose, the tail, the trucks, the wheels. The best designs use the cropping. A face cut off at the eyes. A word that runs under the truck. A pattern that only makes sense when the board is complete.

> "A deck is a poster you can break." — Silk Okafor

## Three approaches that always work

- **The big face** — confrontational, instant, human.
- **The logo as image** — one word, distorted, repeated.
- **The full-bleed texture** — wood grain, concrete, static, chrome.

## The lesson for everyone else

Design for the real conditions of viewing: the glance, the motion, the bad light. A deck graphic is a masterclass in economy. One idea, one second, no excuses.

Then go break it.`,
    },
  ];

  const comments = [
    {
      id: "c1",
      postId: "p1",
      userId: "u-dex",
      body: "The 'one loud thing' rule is undefeated. Also TJ's fit is insane.",
      date: "2026-12-08T20:10:00Z",
    },
    {
      id: "c2",
      postId: "p1",
      userId: "u-silk",
      body: "Wear it in is the whole thing. New clothes have no plot.",
      date: "2026-12-09T08:22:00Z",
    },
    {
      id: "c3",
      postId: "p1",
      userId: "u-nova",
      body: "Thank you both. Part two is coming — different postcode, same energy.",
      date: "2026-12-09T09:01:00Z",
    },
    {
      id: "c4",
      postId: "p3",
      userId: "u-silk",
      body: "The fridge humming in F is such a real detail. Looped this all morning.",
      date: "2026-12-05T09:14:00Z",
    },
    {
      id: "c5",
      postId: "p2",
      userId: "u-nova",
      body: "The missing cat poster being on the list is perfect. Hierarchy > decoration.",
      date: "2026-12-06T14:40:00Z",
    },
  ];

  const tx = db.transaction(() => {
    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (id, handle, name, email, password_hash, bio, avatar, created_at)
       VALUES (@id, @handle, @name, @email, @password, @bio, @avatar, @createdAt)`
    );
    const insertPost = db.prepare(
      `INSERT OR IGNORE INTO posts (id, author_id, title, slug, excerpt, body, category, tags, cover_url, gallery, audio_url, base_likes, base_saves, created_at)
       VALUES (@id, @authorId, @title, @slug, @excerpt, @body, @category, @tags, @cover, @gallery, @audio, @likes, @saves, @date)`
    );
    const insertLike = db.prepare(
      "INSERT OR IGNORE INTO likes (user_id, post_id) VALUES (?, ?)"
    );
    const insertSave = db.prepare(
      "INSERT OR IGNORE INTO saves (user_id, post_id) VALUES (?, ?)"
    );
    const insertComment = db.prepare(
      "INSERT OR IGNORE INTO comments (id, post_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)"
    );

    users.forEach((u) => {
      insertUser.run({
        ...u,
        password: hashPassword("password"),
        createdAt: "2026-10-01T12:00:00Z",
      });
    });

    posts.forEach((p) => {
      insertPost.run({
        id: p.id,
        authorId: p.authorId,
        title: p.title,
        slug: p.slug,
        excerpt: p.excerpt,
        body: p.body,
        category: p.category,
        tags: JSON.stringify(p.tags),
        cover: p.cover,
        gallery: JSON.stringify(p.gallery),
        audio: p.audio ?? null,
        likes: p.likes,
        saves: p.saves,
        date: p.date,
      });
    });

    const seededLikes: [string, string][] = [
      ["u-nova", "p2"],
      ["u-nova", "p4"],
      ["u-nova", "p6"],
      ["u-nova", "p7"],
      ["u-dex", "p1"],
      ["u-dex", "p4"],
      ["u-dex", "p8"],
      ["u-silk", "p1"],
      ["u-silk", "p2"],
      ["u-silk", "p5"],
    ];
    seededLikes.forEach(([u, p]) => insertLike.run(u, p));

    const seededSaves: [string, string][] = [
      ["u-nova", "p2"],
      ["u-nova", "p7"],
      ["u-dex", "p1"],
      ["u-dex", "p6"],
      ["u-silk", "p1"],
      ["u-silk", "p3"],
      ["u-silk", "p9"],
    ];
    seededSaves.forEach(([u, p]) => insertSave.run(u, p));

    comments.forEach((c) => insertComment.run(c.id, c.postId, c.userId, c.body, c.date));
  });

  tx();
}

function createDb(): Database.Database {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const instance = new Database(path.join(DATA_DIR, "zine.db"));
  instance.pragma("journal_mode = WAL");
  instance.pragma("busy_timeout = 5000");
  instance.pragma("foreign_keys = ON");
  instance.exec(SCHEMA);
  const count = instance.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (count.n === 0) seed(instance);
  return instance;
}

const globalForDb = globalThis as unknown as { __zineDb?: Database.Database };

function getDb(): Database.Database {
  if (!globalForDb.__zineDb) globalForDb.__zineDb = createDb();
  return globalForDb.__zineDb;
}

// Opened lazily on first query, so `next build` never needs the data disk.
export const db: Database.Database = new Proxy({} as Database.Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
