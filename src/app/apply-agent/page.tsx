import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { AuthShell } from "@/components/auth/AuthShell";
import { Notice } from "@/components/ui";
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
        <Notice tone="success">You are already an agent.</Notice>
      ) : (
        <AgentForm disabled={Boolean(pending)} />
      )}
    </AuthShell>
  );
}
