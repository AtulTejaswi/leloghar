import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { Badge, Card } from "@/components/ui";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Your profile" };

const roleLabel: Record<string, string> = {
  SEEKER: "Looking to buy or rent",
  OWNER: "Owner",
  AGENT: "Agent",
  ADMIN: "Admin",
};

export default async function ProfilePage({ searchParams }: PageProps<"/account/profile">) {
  const user = await requireUser();
  const params = await searchParams;

  const application = await db.agentApplication.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });

  const emailVerified = Boolean(user.emailVerifiedAt);
  const phoneVerified = Boolean(user.phoneVerifiedAt);
  const needsVerification = !emailVerified && !phoneVerified;

  return (
    <div className="flex max-w-[640px] flex-col gap-6 py-4">
      <div>
        <h2 className="text-2xl">Your profile</h2>
        <p className="mt-1 text-sm text-ink-soft">Details here appear on the enquiries you send.</p>
      </div>

      {params.verified ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Account verified.
        </p>
      ) : null}
      {params.reset ? (
        <p role="status" className="rounded-sm border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          Password changed. You are logged in on this browser only.
        </p>
      ) : null}
      {params.denied ? (
        <p role="alert" className="rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          You do not have access to that page.
        </p>
      ) : null}

      {needsVerification ? (
        <p className="rounded-sm border border-warn-border bg-warn-soft px-3 py-2 text-sm text-warn">
          Your account is not verified.{" "}
          <Link href="/verify" className="font-medium underline">
            Verify now
          </Link>
        </p>
      ) : null}

      <Card className="p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Badge tone="brand">{roleLabel[user.role]}</Badge>
          {user.role === "ADMIN" ? <Badge>Admin</Badge> : null}
          {application?.status === "PENDING" ? <Badge tone="warn">Agent application in review</Badge> : null}
          {application?.status === "REJECTED" ? <Badge tone="danger">Agent application rejected</Badge> : null}
        </div>
        <dl className="mb-5 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-faint">Email</dt>
            <dd>
              {user.email ?? "Not added"}{" "}
              {user.email ? (emailVerified ? <Badge tone="brand">Verified</Badge> : <Badge>Not verified</Badge>) : null}
            </dd>
          </div>
          <div>
            <dt className="text-ink-faint">Mobile</dt>
            <dd>
              {user.phone ?? "Not added"}{" "}
              {user.phone ? (phoneVerified ? <Badge tone="brand">Verified</Badge> : <Badge>Not verified</Badge>) : null}
            </dd>
          </div>
        </dl>
        <ProfileForm
          name={user.name}
          phone={user.phone ?? ""}
          notifyEmail={user.notifyEmail}
          notifySms={user.notifySms}
        />
      </Card>

      {user.role !== "AGENT" && !application ? (
        <p className="text-sm text-ink-soft">
          Work as an agent?{" "}
          <Link href="/apply-agent" className="font-medium text-brand hover:underline">
            Apply as agent
          </Link>
        </p>
      ) : null}
    </div>
  );
}
