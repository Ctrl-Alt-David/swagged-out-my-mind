import Link from "next/link";
import { WriteForm } from "@/components/WriteForm";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Write a post",
  description: "Publish your fits, art, sound and culture. No gatekeepers.",
};

export default async function WritePage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="container">
        <div className="gate">
          <span className="kicker">Draft room / locked</span>
          <h1 className="gate-title">
            You need a <em>key</em>
          </h1>
          <p className="gate-sub">
            Log in or join the zine to publish your work. Free, no gatekeepers, no
            algorithm — just the wall.
          </p>
          <div className="gate-actions">
            <Link href="/login?next=/write" className="btn btn-acid">
              Log in
            </Link>
            <Link href="/signup" className="btn">
              Join the zine
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container write-page">
      <div className="write-head">
        <div>
          <span className="kicker">Draft room / new post</span>
          <h1 className="write-title">
            Make <em>something</em>
          </h1>
        </div>
        <span className="draft-badge">Draft mode</span>
      </div>
      <WriteForm blobEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
    </div>
  );
}
