import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo footer />
            <p className="footer-blurb">
              A street-level zine for fits, art, sound and the people making it. Write it,
              shoot it, upload it. No gatekeepers.
            </p>
          </div>

          <div className="footer-cols">
            <div className="footer-col">
              <h3>Explore</h3>
              <Link href="/explore">The board</Link>
              <Link href="/explore?category=STYLE">Style</Link>
              <Link href="/explore?category=ART">Art</Link>
              <Link href="/explore?category=SOUND">Sound</Link>
              <Link href="/explore?category=CULTURE">Culture</Link>
            </div>
            <div className="footer-col">
              <h3>The zine</h3>
              <Link href="/write">Start writing</Link>
              <Link href="/signup">Become a contributor</Link>
              <Link href="/profile/nova">Nova Ellis</Link>
              <Link href="/profile/dex">Dex Mercer</Link>
            </div>
            <div className="footer-col">
              <h3>Account</h3>
              <Link href="/login">Log in</Link>
              <Link href="/signup">Sign up</Link>
            </div>
          </div>
        </div>

        <div className="footer-wordmark" aria-hidden="true">
          Swagged out
          <span>my mind</span>
        </div>

        <div className="footer-bottom">
          <span>© 2026 Swagged Out My Mind — built on the pavement</span>
          <span>
            <a href="#top">Back to top ↑</a>
          </span>
        </div>
      </div>
    </footer>
  );
}
