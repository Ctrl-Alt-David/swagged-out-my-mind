import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { IconArrow, IconBookmark, IconHeart, IconSpark } from "@/components/Icons";
import { PinCard } from "@/components/PinCard";
import { PostCard, PostRow } from "@/components/PostCard";
import {
  getBoard,
  getCategoryCounts,
  getPosts,
  getSavedPostIds,
} from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { CATEGORIES } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();
  const posts = await getPosts({ limit: 10 });
  const pins = (await getBoard({ limit: 6 })).slice(0, 7);
  const counts = await getCategoryCounts();
  const savedIds = new Set(user ? await getSavedPostIds(user.id) : []);
  const contributors = new Set(posts.map((p) => p.author.id)).size;

  const featured = posts[0];
  const side = posts.slice(1, 5);
  const collage = posts.slice(0, 3);

  if (!featured) {
    return (
      <div className="container" style={{ paddingBlock: 80 }}>
        <div className="empty">
          <h1 className="empty-title">The wall is empty</h1>
          <p className="empty-sub">Be the first to put something up.</p>
          <Link href="/write" className="btn btn-acid">
            Start writing
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* HERO */}
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="kicker">Issue 001 — the pavement edition</span>
            <h1 className="hero-title">
              Wear it.
              <br />
              Make it.
              <br />
              <em>post it.</em>
            </h1>
            <p className="hero-sub">
              A street-level zine for fits, art, sound and culture. Publish your work,
              build a board of everything you love, and skip the gatekeepers.
            </p>
            <div className="hero-actions">
              <Link href={user ? "/write" : "/signup"} className="btn btn-acid">
                Start writing <IconArrow />
              </Link>
              <Link href="/explore" className="btn">
                Explore the board
              </Link>
            </div>
            <div className="hero-meta">
              <span>
                <strong>{posts.length}</strong> stories live
              </span>
              <span>
                <strong>{contributors}</strong> contributors
              </span>
              <span>
                <strong>{pins.length}</strong> pins on the board
              </span>
              <span>Free to publish — always</span>
            </div>
          </div>

          <div className="collage" aria-hidden="false">
            <span className="tape" style={{ top: 6, left: "11%" }} />
            <span className="tape" style={{ bottom: 40, right: "4%", transform: "rotate(28deg)" }} />
            <IconSpark className="hero-star" />
            {collage.map((post, i) => (
              <Link
                key={post.id}
                href={`/post/${post.slug}`}
                className={`collage-card collage-${i + 1}`}
              >
                <img src={post.coverUrl ?? "/seed/fits.svg"} alt={post.title} />
                <span className="collage-label">
                  <span>0{i + 1} / {post.category}</span>
                  <span>@{post.author.handle}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* FEED */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">Fresh drops</span>
              <h2 className="section-title">
                The <em>feed</em>
              </h2>
            </div>
            <Link href="/explore" className="section-link">
              All posts ↗
            </Link>
          </div>

          <div className="feed-grid">
            <PostCard post={featured} variant="featured" />
            <div>
              <div
                className="post-row-meta"
                style={{
                  paddingBottom: 10,
                  borderBottom: "2px solid var(--ink)",
                  marginTop: 0,
                  color: "var(--ink)",
                }}
              >
                Also on the wall <span className="dot" />
              </div>
              {side.map((post) => (
                <PostRow key={post.id} post={post} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BOARD PREVIEW */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">Save it, steal it, study it</span>
              <h2 className="section-title">
                The <em>board</em>
              </h2>
            </div>
            <Link href="/explore" className="section-link">
              Open the board ↗
            </Link>
          </div>

          <div className="board-preview">
            {pins.map((pin) => (
              <PinCard key={pin.key} pin={pin} saved={savedIds.has(pin.postId)} />
            ))}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
              flexWrap: "wrap",
              marginTop: 18,
            }}
          >
            <span className="mono" style={{ color: "var(--muted)", fontSize: 10 }}>
              Fits · flyers · loops · decks · everything in between
            </span>
            <Link href="/explore" className="btn btn-sm">
              See all pins
            </Link>
          </div>
        </div>
      </section>

      {/* CATEGORIES */}
      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">Pick your corner</span>
              <h2 className="section-title">
                Four <em>languages</em>
              </h2>
            </div>
            <span className="mono" style={{ color: "var(--muted)", fontSize: 10 }}>
              {posts.length} posts · {pins.length} pins
            </span>
          </div>

          <div className="cat-grid">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={`/explore?category=${cat}`}
                className="cat-tile"
                data-cat={cat}
              >
                <span className="cat-tile-meta">
                  {String(counts[cat] ?? 0).padStart(2, "0")} posts
                </span>
                <span className="cat-tile-name">{cat}</span>
                <span className="cat-tile-arrow">↗</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta-band">
        <div className="container cta-inner">
          <div>
            <span className="kicker" style={{ color: "var(--acid)" }}>
              No gatekeepers
            </span>
            <h2 className="cta-title" style={{ marginTop: 14 }}>
              Got something
              <br />
              to say? <em>put it on</em>
              <br />
              the internet.
            </h2>
            <p className="cta-sub">Free to publish · fits, art, sound, culture</p>
          </div>
          <Link href={user ? "/write" : "/signup"} className="btn btn-acid">
            Make a post <IconArrow />
          </Link>
        </div>
      </section>

      {/* CONTRIBUTORS */}
      <section className="section section-tight">
        <div className="container">
          <div className="section-head" style={{ marginBottom: 18 }}>
            <span className="mono" style={{ color: "var(--muted)" }}>
              On the masthead
            </span>
            <Link href="/explore" className="section-link">
              Meet the contributors ↗
            </Link>
          </div>
          <div
            style={{
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            {Array.from(
              new Map(posts.map((p) => [p.author.id, p.author])).values()
            ).map((author) => (
              <Link
                key={author.id}
                href={`/profile/${author.handle}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  border: "2px solid var(--ink)",
                  padding: "8px 14px 8px 8px",
                  background: "var(--white)",
                }}
              >
                <Avatar name={author.name} src={author.avatar} size={34} />
                <span>
                  <span
                    style={{
                      display: "block",
                      fontWeight: 700,
                      fontSize: 13,
                      lineHeight: 1.2,
                    }}
                  >
                    {author.name}
                  </span>
                  <span className="mono" style={{ fontSize: 8.5, color: "var(--muted)" }}>
                    @{author.handle}
                  </span>
                </span>
              </Link>
            ))}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                fontFamily: "var(--font-mono)",
                fontSize: 10,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color: "var(--muted)",
              }}
            >
              <IconHeart /> <IconBookmark /> Built for the culture
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
