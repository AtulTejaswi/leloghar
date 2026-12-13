import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { AgentForm } from "./agent-form";

export const metadata: Metadata = { title: "Apply as an agent" };

export default async function ApplyAgentPage() {
  const user = await requireUser();

  const pending = await db.agentApplication.findFirst({
    where: { userId: user.id, status: "PENDING" },
    select: { id: true },
  });

  return (
    <div className="max-w-[480px] py-4">
      <h1 className="text-2xl">Apply as an agent</h1>
      <p className="mt-1 mb-6 text-sm text-ink-soft">
        Agent status is granted by our team, not chosen at sign-up. Tell us about your agency and we reply
        within two working days.
      </p>

      {user.role === "AGENT" ? (
        <p className="rounded-sm border border-brand/30 bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          You are already an agent.
        </p>
      ) : (
        <AgentForm disabled={Boolean(pending)} />
      )}

      <p className="mt-6 text-sm text-ink-soft">
        <Link href="/account/profile" className="text-brand hover:underline">
          Back to profile
        </Link>
      </p>
    </div>
  );
}
