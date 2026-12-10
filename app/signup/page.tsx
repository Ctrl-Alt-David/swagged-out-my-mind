import { AuthForm } from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Join the zine",
  description: "Create a free account and start publishing your work.",
};

type Props = { searchParams: Promise<{ next?: string }> };

export default async function SignupPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(next || "/");

  return (
    <div className="auth">
      <div className="auth-art">
        <img src="/seed/fits.svg" alt="" aria-hidden="true" />
        <span className="kicker" style={{ color: "var(--acid)", position: "relative", zIndex: 1 }}>
          No portfolio required
        </span>
        <div className="auth-art-content">
          <h2 className="auth-art-title">
            Put your work
            <br />
            on the <em>wall</em>.
          </h2>
          <p className="auth-art-sub">Free account · your posts · your board · your people</p>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-box">
          <span className="kicker">Join the zine</span>
          <h1 className="auth-title" style={{ marginTop: 10 }}>
            Get <em>in</em>
          </h1>
          <p className="auth-sub">
            Write about what you love, upload your art, and build a board of everything
            that moves you.
          </p>
          <AuthForm mode="signup" next={next} />
        </div>
      </div>
    </div>
  );
}
