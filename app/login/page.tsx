import { AuthForm } from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Log in",
  description: "Log in to save pins and publish your work.",
};

type Props = { searchParams: Promise<{ next?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(next || "/");

  return (
    <div className="auth">
      <div className="auth-art">
        <img src="/seed/loops.svg" alt="" aria-hidden="true" />
        <span className="kicker" style={{ color: "var(--acid)", position: "relative", zIndex: 1 }}>
          Members only-ish
        </span>
        <div className="auth-art-content">
          <h2 className="auth-art-title">
            Welcome back
            <br />
            to the <em>board</em>.
          </h2>
          <p className="auth-art-sub">Pick up where you left off · save pins · write posts</p>
        </div>
      </div>

      <div className="auth-panel">
        <div className="auth-box">
          <span className="kicker">Log in</span>
          <h1 className="auth-title" style={{ marginTop: 10 }}>
            Back on the <em>wall</em>
          </h1>
          <p className="auth-sub">
            Your saved pins and drafts are waiting. No password hints, no nonsense.
          </p>
          <AuthForm mode="login" next={next} />
        </div>
      </div>
    </div>
  );
}
