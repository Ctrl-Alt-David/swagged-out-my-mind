import Link from "next/link";
import { PinCard } from "@/components/PinCard";
import {
  getBoard,
  getCategoryCounts,
  getSavedPostIds,
} from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { CATEGORIES, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "The board",
  description: "Pins for fits, art, sound and culture. Save what moves you.",
};

type Props = {
  searchParams: Promise<{ category?: string; q?: string }>;
};

export default async function ExplorePage({ searchParams }: Props) {
  const params = await searchParams;
  const rawCategory = (params.category ?? "").toUpperCase();
  const active = CATEGORIES.includes(rawCategory as Category)
    ? (rawCategory as Category)
    : null;
  const query = (params.q ?? "").trim();

  const user = await getCurrentUser();
  const pins = await getBoard({ category: active, query: query || null });
  const counts = await getCategoryCounts();
  const savedIds = new Set(user ? await getSavedPostIds(user.id) : []);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  const chipHref = (cat: string | null) => {
    const sp = new URLSearchParams();
    if (cat) sp.set("category", cat);
    if (query) sp.set("q", query);
    const qs = sp.toString();
    return qs ? `/explore?${qs}` : "/explore";
  };

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="kicker">Everything worth saving</span>
          <h1 className="page-title">
            The <em>board</em>
          </h1>
          <p className="page-sub">
            A pinboard for fits, flyers, loops and the things that make you look twice.
            Hit save and keep it for later — no algorithm, just taste.
          </p>
        </div>
      </section>

      <div className="container">
        <div className="filter-bar">
          <div className="filters">
            <Link
              href={chipHref(null)}
              className={`chip ${!active ? "active" : ""}`}
              scroll={false}
            >
              All <span className="chip-count">{total}</span>
            </Link>
            {CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={chipHref(cat)}
                className={`chip ${active === cat ? "active" : ""}`}
                scroll={false}
              >
                {cat} <span className="chip-count">{counts[cat] ?? 0}</span>
              </Link>
            ))}
          </div>

          <form className="search-form" action="/explore" method="get">
            {active ? <input type="hidden" name="category" value={active} /> : null}
            <input
              type="search"
              name="q"
              placeholder="Search the board…"
              defaultValue={query}
              aria-label="Search the board"
            />
            <button type="submit">Go</button>
          </form>
        </div>

        <div className="result-note">
          {pins.length} pins
          {active ? ` · ${active.toLowerCase()}` : ""}
          {query ? ` · “${query}”` : ""}
        </div>

        {pins.length ? (
          <div className="masonry" style={{ paddingBottom: 60 }}>
            {pins.map((pin) => (
              <PinCard
                key={pin.key}
                pin={pin}
                saved={savedIds.has(pin.postId)}
              />
            ))}
          </div>
        ) : (
          <div className="empty" style={{ marginBottom: 60 }}>
            <h2 className="empty-title">Nothing pinned here yet</h2>
            <p className="empty-sub">
              Try another corner of the board — or be the first to put something up.
            </p>
            <div className="gate-actions">
              <Link href="/explore" className="btn">
                Clear filters
              </Link>
              <Link href="/write" className="btn btn-acid">
                Publish something
              </Link>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
