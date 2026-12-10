"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AuthForm({ mode, next }: { mode: "login" | "signup"; next?: string }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isLogin = mode === "login";
  const destination = next || (isLogin ? "/" : "/write");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    setPending(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isLogin ? { identifier, password } : { name, handle, email, password }
        ),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      router.push(destination);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setPending(false);
    }
  }

  function fillDemo() {
    setIdentifier("nova@swagged.dev");
    setPassword("password");
  }

  return (
    <form onSubmit={submit}>
      {error ? <div className="error-box">{error}</div> : null}

      {!isLogin ? (
        <>
          <div className="field">
            <label className="label" htmlFor="auth-name">
              Name
            </label>
            <input
              id="auth-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nova Ellis"
              autoComplete="name"
              required
            />
          </div>
          <div className="field">
            <label className="label" htmlFor="auth-handle">
              Handle
            </label>
            <input
              id="auth-handle"
              className="input"
              value={handle}
              onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, "").toLowerCase())}
              placeholder="nova"
              autoComplete="username"
              required
            />
            <div className="field-hint">Letters, numbers, underscore · 3–20 characters</div>
          </div>
          <div className="field">
            <label className="label" htmlFor="auth-email">
              Email
            </label>
            <input
              id="auth-email"
              className="input"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@somewhere.com"
              autoComplete="email"
              required
            />
          </div>
        </>
      ) : (
        <div className="field">
          <label className="label" htmlFor="auth-identifier">
            Email or handle
          </label>
          <input
            id="auth-identifier"
            className="input"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="nova@swagged.dev"
            autoComplete="username"
            required
          />
        </div>
      )}

      <div className="field">
        <label className="label" htmlFor="auth-password">
          Password
        </label>
        <input
          id="auth-password"
          className="input"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={isLogin ? "password" : "At least 6 characters"}
          autoComplete={isLogin ? "current-password" : "new-password"}
          minLength={6}
          required
        />
      </div>

      <button type="submit" className="btn btn-acid btn-wide" disabled={pending}>
        {pending ? "Working…" : isLogin ? "Log in ↗" : "Join the zine ↗"}
      </button>

      {isLogin ? (
        <div className="demo-box">
          <span className="mono">Demo account</span>
          <code>nova@swagged.dev</code> / <code>password</code>
          <div>
            <button type="button" className="demo-fill" onClick={fillDemo}>
              Fill demo details ↑
            </button>
          </div>
        </div>
      ) : null}

      <p className="auth-alt">
        {isLogin ? (
          <>
            No account yet? <Link href="/signup">Join the zine</Link>
          </>
        ) : (
          <>
            Already a contributor? <Link href="/login">Log in</Link>
          </>
        )}
      </p>
    </form>
  );
}
