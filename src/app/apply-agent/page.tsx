import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { AuthShell } from "@/components/auth/AuthShell";
import { AgentForm } from "./agent-form";

export const metadata: Metadata = { title: "Apply as an agent" };

export default async function ApplyAgentPage() {
  const user = await requireUser();

  const pending = await db.agentApplication.findFirst({
    where: { userId: user.id, status: "PENDING" },
    select: { id: true },
  });

  return (
    <AuthShell
      title="Apply as an agent"
      intro="Agent status is granted by our team, not chosen at sign-up. We reply within two working days."
      footer={
        <Link href="/account/profile" className="text-sm text-brand hover:underline">
          Back to your profile
        </Link>
      }
    >
      {user.role === "AGENT" ? (
        <p className="rounded-[var(--radius-sm)] border border-success-border bg-brand-soft px-3 py-2 text-sm text-brand-dark">
          You are already an agent.
        </p>
      ) : (
        <AgentForm disabled={Boolean(pending)} />
      )}
    </AuthShell>
  );
}
