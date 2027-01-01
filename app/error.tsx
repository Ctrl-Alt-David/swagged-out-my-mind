"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container" style={{ paddingBlock: 80 }}>
      <div className="gate">
        <span className="kicker">Server error / 500</span>
        <h1 className="gate-title">
          Something <em>broke</em> on our end
        </h1>
        <p className="gate-sub">
          The page hit a server-side error
          {error.digest ? ` (digest ${error.digest})` : ""}. If this is a fresh
          deploy, make sure Postgres is connected and the environment variables are
          set for Production, then redeploy.
        </p>
        <div className="gate-actions">
          <button type="button" className="btn btn-acid" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/api/health" className="btn">
            Run diagnostics
          </Link>
        </div>
      </div>
    </div>
  );
}
