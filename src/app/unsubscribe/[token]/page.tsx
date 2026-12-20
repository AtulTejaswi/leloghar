import type { Metadata } from "next";
import Link from "next/link";
import { Button, ButtonLink, Card, Notice, PageHeader } from "@/components/ui";
import { confirmUnsubscribeAction } from "@/app/actions/email-preferences";
import { db } from "@/server/db";
import { readUnsubscribeToken, unsubscribeLabel } from "@/server/unsubscribe";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({ params, searchParams }: PageProps<"/unsubscribe/[token]">) {
  const { token } = await params;
  const query = await searchParams;
  const parsed = readUnsubscribeToken(token);
  const user = parsed
    ? await db.user.findUnique({ where: { id: parsed.userId }, select: { email: true, name: true } })
    : null;

  if (!parsed || !user) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-5 py-4">
        <PageHeader bordered={false} title="Email settings" />
        <Notice tone="danger">This unsubscribe link is not valid. Sign in and change your email settings from your profile.</Notice>
        <div>
          <ButtonLink href="/account/profile" variant="secondary">
            Open profile
          </ButtonLink>
        </div>
      </div>
    );
  }

  const label = unsubscribeLabel[parsed.scope];
  const done = query.done === "1";
  const failed = query.error === "1";

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 py-4">
      <PageHeader
        bordered={false}
        title="Email settings"
        description="Choose which emails you get from your account."
      />

      {done ? (
        <Notice tone="success">You are unsubscribed from {label} emails.</Notice>
      ) : null}
      {failed ? <Notice tone="danger">We could not change your settings. Try the link again.</Notice> : null}

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <p className="text-sm text-ink">
          Account: <span className="font-medium">{user.email ?? user.name}</span>
        </p>
        {done ? (
          <p className="text-sm text-ink-soft">
            You can turn this email type back on at any time in your profile.{" "}
            <Link href="/account/profile" className="font-medium text-brand hover:underline">
              Manage email settings
            </Link>
          </p>
        ) : (
          <>
            <p className="text-sm text-ink-soft">
              Stop {label} emails for this account? Other account emails still work.
            </p>
            <form action={confirmUnsubscribeAction}>
              <input type="hidden" name="token" value={token} />
              <Button type="submit">Unsubscribe</Button>
            </form>
            <p className="text-[13px] text-ink-soft">
              Or change all email choices in your{" "}
              <Link href="/account/profile" className="font-medium text-brand hover:underline">
                profile
              </Link>
              .
            </p>
          </>
        )}
      </Card>
    </div>
  );
}
