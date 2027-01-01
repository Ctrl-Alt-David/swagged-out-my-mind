import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminPanel } from "@/components/AdminPanel";
import { getAdminUsers } from "@/lib/queries";
import { getCurrentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Admin",
  description: "Manage accounts on Swagged Out My Mind.",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin");

  if (!user.isAdmin) {
    return (
      <div className="container">
        <div className="gate">
          <span className="kicker">Admin only</span>
          <h1 className="gate-title">
            Nothing to see <em>here</em>
          </h1>
          <p className="gate-sub">
            This is the back office. Your account doesn&apos;t have admin access.
          </p>
          <div className="gate-actions">
            <Link href="/" className="btn btn-acid">
              Back to the feed
            </Link>
            <Link href={`/profile/${user.handle}`} className="btn">
              Your profile
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const users = await getAdminUsers();

  return (
    <>
      <section className="page-head">
        <div className="container">
          <span className="kicker">Back office</span>
          <h1 className="page-title">
            Account <em>desk</em>
          </h1>
          <p className="page-sub">
            Create accounts, reset passwords, promote admins and clear out the dead
            weight.
          </p>
        </div>
      </section>

      <section className="section admin-section">
        <div className="container">
          <AdminPanel users={users} currentUserId={user.id} />
        </div>
      </section>
    </>
  );
}
