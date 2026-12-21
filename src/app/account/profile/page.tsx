import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { becomeOwnerAction } from "@/app/actions/listings";
import { Badge, Button, ButtonLink, Card, Notice, PageHeader } from "@/components/ui";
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
  const canSwitchToOwner = user.role === "SEEKER";

  return (
    <div className="flex w-full max-w-[680px] flex-col gap-6">
      <PageHeader bordered={false} title="Your profile" description="Details here appear on the enquiries you send." />

      {params.verified ? <Notice tone="success">Account verified.</Notice> : null}
      {params.reset ? (
        <Notice tone="success">Password changed. You are logged in on this browser only.</Notice>
      ) : null}
      {params.denied ? <Notice tone="danger">You do not have access to that page.</Notice> : null}
      {needsVerification ? (
        <Notice
          tone="warn"
          action={
            <ButtonLink href="/verify" variant="secondary" size="sm">
              Verify now
            </ButtonLink>
          }
        >
          Your account is not verified.
        </Notice>
      ) : null}

      <Card as="section" className="flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-heading">Contact details</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">{roleLabel[user.role] ?? user.role}</Badge>
            {application?.status === "PENDING" ? <Badge tone="warn">Agent application in review</Badge> : null}
            {application?.status === "REJECTED" ? <Badge tone="danger">Agent application rejected</Badge> : null}
          </div>
        </div>

        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-ink-faint">Email</dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-2">
              {user.email ?? "Not added"}
              {user.email ? emailVerified ? <Badge tone="brand">Email verified</Badge> : <Badge>Not verified</Badge> : null}
            </dd>
          </div>
          <div>
            <dt className="text-ink-faint">Mobile</dt>
            <dd className="mt-0.5 flex flex-wrap items-center gap-2">
              {user.phone ?? "Not added"}
              {user.phone ? phoneVerified ? <Badge tone="brand">Phone verified</Badge> : <Badge>Not verified</Badge> : null}
            </dd>
          </div>
          {user.role === "AGENT" ? (
            <div className="sm:col-span-2">
              <dt className="text-ink-faint">RERA number (as supplied)</dt>
              <dd className="mt-0.5">
                {user.reraNumber ?? "Not added"}
                {user.reraNumber ? (
                  <span className="mt-0.5 block text-[12px] text-ink-faint">
                    Shown as supplied. Leloghar does not verify RERA registration.
                  </span>
                ) : null}
              </dd>
            </div>
          ) : null}
        </dl>

        <ProfileForm
          name={user.name}
          phone={user.phone ?? ""}
          notifyEmail={user.notifyEmail}
          notifySms={user.notifySms}
          notifySavedSearches={user.notifySavedSearches}
          notifyExpiryReminders={user.notifyExpiryReminders}
        />
      </Card>

      <Card as="section" className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="text-heading">Password</h2>
        <p className="text-sm text-ink-soft">
          We send a 6-digit code to your email or mobile before you can set a new password. Other browsers are logged
          out when the password changes.
        </p>
        <div>
          <ButtonLink href="/forgot-password" variant="secondary">
            Change password
          </ButtonLink>
        </div>
      </Card>

      <Card as="section" className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="text-heading">Switch to an owner account</h2>
        {canSwitchToOwner ? (
          <>
            <p className="text-sm text-ink-soft">
              Owners can post properties. It takes one click, and you can still search and save homes.
            </p>
            <form action={becomeOwnerAction}>
              <Button type="submit" variant="secondary">
                Switch to owner account
              </Button>
            </form>
          </>
        ) : (
          <p className="text-sm text-ink-soft">
            Your account can post properties ({roleLabel[user.role] ?? user.role}).{" "}
            <Link href="/dashboard" className="font-medium text-brand hover:underline">
              Open your dashboard
            </Link>
            .
          </p>
        )}
      </Card>

      <Card as="section" className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="text-heading">Apply as an agent</h2>
        {user.role === "AGENT" ? (
          <Notice tone="success">You are an agent. Your agency name appears on your listings.</Notice>
        ) : application?.status === "PENDING" ? (
          <Notice tone="info">Your agent application is in review. We reply within two working days.</Notice>
        ) : (
          <>
            {application?.status === "REJECTED" ? (
              <Notice tone="danger">Your last application was not approved. You can apply again.</Notice>
            ) : (
              <p className="text-sm text-ink-soft">
                Agent status is granted by our team, not chosen at sign-up. Tell us your agency name and we reply within
                two working days.
              </p>
            )}
            <div>
              <ButtonLink href="/apply-agent" variant="secondary">
                {application?.status === "REJECTED" ? "Apply again" : "Apply as agent"}
              </ButtonLink>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
