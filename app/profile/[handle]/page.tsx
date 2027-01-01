import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/PostCard";
import { getAuthorByHandle, getPosts } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { formatDate } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props) {
  const { handle } = await params;
  const author = await getAuthorByHandle(handle);
  if (!author) return { title: "Contributor not found" };
  return {
    title: `${author.name} (@${author.handle})`,
    description: author.bio || `Posts by ${author.name} on Swagged Out My Mind.`,
  };
}

export default async function ProfilePage({ params }: Props) {
  const { handle } = await params;
  const author = await getAuthorByHandle(handle);
  if (!author) notFound();

  const viewer = await getCurrentUser();
  const posts = await getPosts({ authorId: author.id, limit: 40 });
  const isOwner = viewer?.id === author.id;

  return (
    <>
      <section className="profile-head">
        <div className="container profile-inner">
          <div className="profile-avatar">
            {author.avatar ? (
              <img src={author.avatar} alt={author.name} />
            ) : (
              author.name
                .split(" ")
                .map((w) => w[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()
            )}
          </div>

          <div className="profile-meta">
            <span className="kicker">Contributor since {formatDate(author.createdAt)}</span>
            <h1 className="profile-name" style={{ marginTop: 10 }}>
              {author.name}
            </h1>
            <div className="profile-handle">@{author.handle}</div>
            <p className="profile-bio">
              {author.bio || "No bio yet — just here for the culture."}
            </p>

            <div className="profile-stats">
              <div className="profile-stat">
                <b>{author.postCount}</b>
                <span>Posts</span>
              </div>
              <div className="profile-stat">
                <b>{author.totalLikes}</b>
                <span>Likes</span>
              </div>
              <div className="profile-stat">
                <b>{author.totalSaves}</b>
                <span>Saves</span>
              </div>
            </div>

            <div className="profile-actions">
              {isOwner ? (
                <>
                  <Link href="/write" className="btn btn-acid btn-sm">
                    New post
                  </Link>
                  <Link href="/explore" className="btn btn-sm">
                    Browse the board
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/explore" className="btn btn-sm">
                    Browse the board
                  </Link>
                  <Link href="/signup" className="btn btn-acid btn-sm">
                    Start your own wall
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">The work</span>
              <h2 className="section-title">
                Posts by <em>{author.name.split(" ")[0]}</em>
              </h2>
            </div>
            <span className="mono" style={{ color: "var(--muted)", fontSize: 10 }}>
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </span>
          </div>

          {posts.length ? (
            <div className="post-grid">
              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <h2 className="empty-title">Nothing published yet</h2>
              <p className="empty-sub">
                {isOwner
                  ? "The wall is waiting. Put your first piece up."
                  : "This contributor is still cooking. Check back soon."}
              </p>
              {isOwner ? (
                <Link href="/write" className="btn btn-acid">
                  Write your first post
                </Link>
              ) : null}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
