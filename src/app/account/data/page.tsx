import type { Metadata } from "next";
import { requireUser } from "@/server/auth/require";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { CloseAccountForm } from "./close-account-form";

export const metadata: Metadata = { title: "Your data and account" };

export default async function AccountDataPage() {
  await requireUser();

  return (
    <div className="flex w-full max-w-[680px] flex-col gap-6">
      <PageHeader
        bordered={false}
        title="Your data and account"
        description="Download a copy of your data, or close your account."
      />

      <Card as="section" className="flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="text-heading">Export your data</h2>
        <p className="text-sm text-ink-soft">
          Download one JSON file with your profile, listings, favourites, saved searches, enquiries,
          payments, invoices, refunds, reports and agent application. Passwords, session tokens and
          authenticator secrets are never included.
        </p>
        <div>
          <ButtonLink href="/api/account/export" variant="secondary">
            Download my data (JSON)
          </ButtonLink>
        </div>
      </Card>

      <Card as="section" className="flex flex-col gap-4 p-4 sm:p-5">
        <h2 className="text-heading">Close your account</h2>
        <p className="text-sm text-ink-soft">
          Closing your account is permanent. You are logged out on every browser and cannot log in again.
        </p>
        <div className="flex flex-col gap-2 text-sm text-ink-soft">
          <p className="font-medium text-ink">What we remove or stop</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Your name, email address, phone number, agency name and password are removed.</li>
            <li>All your listings are closed and removed from search. Any Sponsored placement ends.</li>
            <li>Saved searches, favourites, your agent application and pending emails are deleted.</li>
            <li>Active sessions and login codes are deleted.</li>
          </ul>
          <p className="font-medium text-ink">What we keep and why</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Closed listing records and their status history are kept for moderation and safety records.</li>
            <li>Enquiry records are kept because the other person may rely on them. They still show the contact details you entered in an enquiry.</li>
            <li>Payments, invoices, refunds and audit logs are kept for tax, accounting and fraud records.</li>
          </ul>
        </div>
        <CloseAccountForm />
      </Card>
    </div>
  );
}
