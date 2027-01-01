import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { CommentForm } from "@/components/CommentForm";
import { IconBookmark, IconHeart } from "@/components/Icons";
import { PostActions } from "@/components/PostActions";
import { Prose } from "@/components/Prose";
import {
  getAuthorByHandle,
  getComments,
  getPostBySlug,
  getPosts,
} from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";
import { formatDate, readTime } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: "Post not found" };
  return {
    title: post.title,
    description: post.excerpt,
    openGraph: {
      title: post.title,
      description: post.excerpt,
      images: post.coverUrl ? [post.coverUrl] : undefined,
    },
  };
}

export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const user = await getCurrentUser();
  const post = await getPostBySlug(slug, user?.id);
  if (!post) notFound();

  const comments = await getComments(post.id);
  const author = await getAuthorByHandle(post.author.handle);
  const related = (await getPosts({ authorId: post.author.id, limit: 4 })).filter(
    (p) => p.id !== post.id
  );
  const loginHref = `/login?next=${encodeURIComponent(`/post/${post.slug}`)}`;

  return (
    <article className="post-page">
      <div className="container">
        <header className="post-header">
          <span className="kicker">
            {post.category} / issue 001
          </span>
          <h1 className="article-title">{post.title}</h1>
          <p className="article-excerpt">{post.excerpt}</p>

          <div className="post-byline-row">
            <div className="post-byline-author">
              <Avatar name={post.author.name} src={post.author.avatar} size={42} />
              <div>
                <div className="byline-name">
                  <Link href={`/profile/${post.author.handle}`}>{post.author.name}</Link>
                </div>
                <div className="byline-meta">
                  @{post.author.handle} · {formatDate(post.createdAt)} · {readTime(post.body)} min
                  read
                </div>
              </div>
            </div>
            <div className="post-stats">
              <span className="stat">
                <IconHeart filled={post.liked} /> {post.likeCount}
              </span>
              <span className="stat">
                <IconBookmark filled={post.saved} /> {post.saveCount}
              </span>
              <span className="stat">{post.commentCount} comments</span>
            </div>
          </div>
        </header>

        {post.coverUrl ? (
          <figure className="post-cover">
            <img src={post.coverUrl} alt={post.title} />
          </figure>
        ) : null}

        <div className="post-content-grid">
          <aside className="post-rail">
            <div>
              <div className="rail-label">Filed under</div>
              <div className="rail-tags" style={{ marginTop: 8 }}>
                {post.tags.length ? (
                  post.tags.map((tag) => (
                    <Link key={tag} href={`/explore?q=${encodeURIComponent(tag)}`} className="tag">
                      {tag}
                    </Link>
                  ))
                ) : (
                  <span className="tag">{post.category}</span>
                )}
              </div>
            </div>
            <div>
              <div className="rail-label">Reading time</div>
              <div className="mono" style={{ fontSize: 10, marginTop: 5 }}>
                {readTime(post.body)} minutes
              </div>
            </div>
            <div>
              <div className="rail-label">Issue</div>
              <div className="mono" style={{ fontSize: 10, marginTop: 5 }}>
                001 — pavement
              </div>
            </div>
            {post.audioUrl ? (
              <div>
                <div className="rail-label">Contains audio</div>
                <div className="mono" style={{ fontSize: 10, marginTop: 5 }}>
                  ♫ press play
                </div>
              </div>
            ) : null}
          </aside>

          <div>
            <Prose body={post.body} />

            {post.audioUrl ? (
              <div className="audio-card">
                <div className="audio-card-top">
                  <span className="audio-title">♫ Listen to this piece</span>
                  <span className="audio-live">Now playing</span>
                </div>
                <div className="waveform" aria-hidden="true">
                  {Array.from({ length: 44 }).map((_, i) => (
                    <span
                      key={i}
                      className="wave-bar"
                      style={{ height: `${18 + ((i * 37) % 82)}%` }}
                    />
                  ))}
                </div>
                <audio controls preload="metadata" src={post.audioUrl}>
                  Your browser does not support audio playback.
                </audio>
              </div>
            ) : null}

            {post.gallery.length ? (
              <div className="post-gallery">
                <div className="post-gallery-label">
                  From the piece — {post.gallery.length}{" "}
                  {post.gallery.length === 1 ? "image" : "images"}
                </div>
                <div className="post-gallery-grid">
                  {post.gallery.map((src, i) => (
                    <img key={src} src={src} alt={`${post.title} — image ${i + 1}`} />
                  ))}
                </div>
              </div>
            ) : null}

            <PostActions
              postId={post.id}
              title={post.title}
              initialLiked={Boolean(post.liked)}
              initialSaved={Boolean(post.saved)}
              likeCount={post.likeCount}
              saveCount={post.saveCount}
            />

            {author ? (
              <div className="author-box">
                <Avatar name={author.name} src={author.avatar} size={62} />
                <div>
                  <div className="author-box-name">
                    <Link href={`/profile/${author.handle}`}>{author.name}</Link>
                  </div>
                  <div className="author-box-handle">
                    @{author.handle} · {author.postCount} posts · {author.totalLikes} likes
                  </div>
                  <p className="author-box-bio">{author.bio}</p>
                  <Link
                    href={`/profile/${author.handle}`}
                    className="section-link"
                    style={{ display: "inline-block", marginTop: 12, fontSize: 9 }}
                  >
                    View profile ↗
                  </Link>
                </div>
              </div>
            ) : null}

            <section className="comments" id="comments">
              <h2 className="comments-title">
                Comments <span>{comments.length}</span>
              </h2>

              {comments.length ? (
                comments.map((comment) => (
                  <div className="comment" key={comment.id}>
                    <Avatar name={comment.author.name} src={comment.author.avatar} size={36} />
                    <div>
                      <div className="comment-head">
                        <Link
                          href={`/profile/${comment.author.handle}`}
                          className="comment-author"
                        >
                          {comment.author.name}
                        </Link>
                        <span className="comment-time">
                          {formatDate(comment.createdAt)}
                        </span>
                      </div>
                      <p className="comment-body">{comment.body}</p>
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ color: "var(--muted)", fontSize: 14 }}>
                  No comments yet. Be the first to say something real.
                </p>
              )}

              {user ? (
                <CommentForm postId={post.id} />
              ) : (
                <div className="comment-login">
                  <Link href={loginHref}>Log in</Link> to join the conversation.
                </div>
              )}
            </section>
          </div>

          <aside className="post-rail rail-comments">
            {related.length ? (
              <div>
                <div className="rail-label">More from {post.author.name.split(" ")[0]}</div>
                <div className="rail-more" style={{ marginTop: 10 }}>
                  {related.slice(0, 3).map((item) => (
                    <Link key={item.id} href={`/post/${item.slug}`}>
                      {item.coverUrl ? <img src={item.coverUrl} alt="" /> : <span />}
                      <b>{item.title}</b>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <div className="rail-label">The board</div>
              <p
                className="mono"
                style={{
                  fontSize: 9,
                  lineHeight: 1.6,
                  color: "var(--muted)",
                  marginTop: 6,
                }}
              >
                Save this piece and it lands on your board. No algorithm, just taste.
              </p>
              <Link
                href="/explore"
                className="section-link"
                style={{ display: "inline-block", marginTop: 8, fontSize: 9 }}
              >
                Open the board ↗
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}
