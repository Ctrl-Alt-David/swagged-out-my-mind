import Link from "next/link";
import { IconArrow } from "@/components/Icons";

export default function NotFound() {
  return (
    <div className="notfound">
      <div>
        <div className="notfound-code">404</div>
        <h1 className="notfound-title">This wall is blank</h1>
        <p className="notfound-sub">
          The post, pin or person you&apos;re looking for isn&apos;t here. Might have been
          painted over.
        </p>
        <div className="gate-actions">
          <Link href="/" className="btn btn-acid">
            Back to the feed <IconArrow />
          </Link>
          <Link href="/explore" className="btn">
            Open the board
          </Link>
        </div>
      </div>
    </div>
  );
}
