"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Avatar } from "./Avatar";
import { Logo } from "./Logo";

type NavUser =
  | { name: string; handle: string; avatar: string | null; isAdmin?: boolean }
  | null;

const LINKS = [
  { href: "/", label: "Read" },
  { href: "/explore", label: "Board" },
  { href: "/write", label: "Write" },
];

export function Nav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = user?.isAdmin
    ? [...LINKS, { href: "/admin", label: "Admin" }]
    : LINKS;

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <header className="site-header" id="top">
      <div className="container nav-inner">
        <Logo />

        <nav className="nav-links" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`nav-link ${isActive(link.href) ? "active" : ""}`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="nav-right">
          {user ? (
            <>
              <Link href={`/profile/${user.handle}`} className="nav-user">
                <Avatar name={user.name} src={user.avatar} size={30} />
                <span className="nav-user-name">@{user.handle}</span>
              </Link>
              <form action="/api/auth/logout" method="post">
                <button type="submit" className="nav-logout">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="nav-link">
                Log in
              </Link>
              <Link href="/signup" className="btn btn-acid btn-sm">
                Join the zine
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="nav-toggle"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          {open ? "✕" : "☰"}
        </button>
      </div>

      <div className={`mobile-menu ${open ? "open" : ""}`}>
        {links.map((link) => (
          <Link key={link.href} href={link.href} onClick={() => setOpen(false)}>
            {link.label}
          </Link>
        ))}
        {user ? (
          <>
            <Link href={`/profile/${user.handle}`} onClick={() => setOpen(false)}>
              @{user.handle}
            </Link>
            <form action="/api/auth/logout" method="post">
              <button type="submit" style={{ color: "#ff4d17" }}>
                Log out
              </button>
            </form>
          </>
        ) : (
          <>
            <Link href="/login" onClick={() => setOpen(false)}>
              Log in
            </Link>
            <Link href="/signup" onClick={() => setOpen(false)}>
              Join the zine
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
