import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdminRole } from "@/server/admin/require";
import { getAdminCredential } from "@/server/admin/credential";
import { Button, Input, PageHeader } from "@/components/ui";
import {
  confirmEnrolmentAction,
  startEnrolmentAction,
  verifySecondFactorAction,
} from "@/app/admin/actions";

export const metadata: Metadata = { title: "Admin second factor" };

/** The secret and recovery codes from startEnrolmentAction, kept for 15 minutes. */
type Setup = { secret: string; recoveryCodes: string[]; otpauth: string; account: string };

async function readSetup(): Promise<Setup | null> {
  const raw = (await cookies()).get("lelo_admin_setup")?.value;
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Setup;
  } catch {
    return null;
  }
}

export default async function AdminSecondFactorPage({ searchParams }: PageProps<"/admin/2fa">) {
  const user = await requireAdminRole();
  // Already passed in this session: nothing to do here.
  if (user.secondFactorAt) redirect("/admin");

  const credential = await getAdminCredential(user.id);
  const setup = credential && !credential.confirmedAt ? await readSetup() : null;
  const params = await searchParams;
  const error = typeof params.err === "string" ? params.err : null;

  return (
    <div className="max-w-[680px]">
      <PageHeader
        bordered={false}
        title="Second factor"
        description="Admin accounts need a code from an authenticator app, in this browser, before they can open any admin page. A stolen password alone is not enough."
      />

      {error ? (
        <p role="alert" className="mt-3 rounded-sm border border-danger bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {!credential ? (
        <section className="mt-4 rounded-md border border-line bg-surface p-4">
          <h2 className="font-medium">Set up the authenticator app</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Use Google Authenticator, Microsoft Authenticator, Authy or any TOTP app. You get a secret
            and 8 backup codes. Keep the codes somewhere safe: each one works once.
          </p>
          <form action={startEnrolmentAction} className="mt-3">
            <Button type="submit" size="sm">
              Start setup
            </Button>
          </form>
        </section>
      ) : !credential.confirmedAt ? (
        <section className="mt-4 flex flex-col gap-4 rounded-md border border-line bg-surface p-4">
          <div>
            <h2 className="font-medium">1. Add this key to your app</h2>
            {setup ? (
              <>
                <p className="mt-1 text-sm text-ink-soft">Account: {setup.account}</p>
                <code className="mt-2 block break-all rounded-sm border border-line bg-page px-3 py-2 font-mono text-sm">
                  {setup.secret}
                </code>
                <p className="mt-2 text-[13px] text-ink-soft">
                  On a phone, this link opens the app directly:{" "}
                  <a href={setup.otpauth} className="break-all text-brand hover:underline">
                    otpauth link
                  </a>
                </p>
              </>
            ) : (
              <p className="mt-1 text-sm text-ink-soft">
                The setup session expired. Start setup again to get a new key.
              </p>
            )}
          </div>

          {setup ? (
            <div>
              <h2 className="font-medium">Backup codes</h2>
              <p className="mt-1 text-[13px] text-ink-soft">
                Write these down now. They are shown once. Each one signs in one time if you lose the phone.
              </p>
              <ul className="mt-2 grid grid-cols-2 gap-1 font-mono text-sm">
                {setup.recoveryCodes.map((code) => (
                  <li key={code} className="rounded-sm border border-line bg-page px-2 py-1">
                    {code}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <form action={confirmEnrolmentAction} className="flex flex-col gap-3">
            <h2 className="font-medium">2. Enter the 6-digit code</h2>
            <Input
              label="Code from the app"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={11}
              required
            />
            <div>
              <Button type="submit" size="sm">
                Turn on second factor
              </Button>
            </div>
          </form>
        </section>
      ) : (
        <section className="mt-4 flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
          <h2 className="font-medium">Enter your code</h2>
          <p className="text-sm text-ink-soft">
            The 6-digit code from your authenticator app. A backup code works too.
          </p>
          <form action={verifySecondFactorAction} className="flex flex-col gap-3">
            <Input
              label="Code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={11}
              required
            />
            <div>
              <Button type="submit" size="sm">
                Continue
              </Button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
