import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { ButtonLink, Notice, PageHeader } from "@/components/ui";
import { confirmAvailabilityToken } from "@/server/listings/availability";

export const metadata: Metadata = {
  title: "Confirm availability",
  robots: { index: false, follow: false },
};

/** One-click link from the day-20 and day-40 availability check emails. */
export default async function ConfirmAvailabilityPage({
  params,
}: PageProps<"/confirm-availability/[token]">) {
  const { token } = await params;
  const result = await confirmAvailabilityToken(decodeURIComponent(token));

  if (!result.ok) {
    return (
      <div className="mx-auto flex max-w-xl flex-col gap-4 py-6">
        <PageHeader bordered={false} title="Could not confirm availability" />
        <Notice tone="danger">{result.error}</Notice>
        <ButtonLink href="/dashboard/listings" variant="secondary" className="self-start">
          Go to my listings
        </ButtonLink>
      </div>
    );
  }

  revalidatePath(`/property/${result.listingId}`);
  revalidatePath("/dashboard/listings");
  revalidatePath("/search");

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-4 py-6">
      <PageHeader
        bordered={false}
        eyebrow="Availability confirmed"
        title="Thanks — the listing stays live"
        description={`“${result.title}” is marked confirmed available today. We will check again as it gets older.`}
      />
      <Notice tone="success">
        If the home is sold or rented, mark it closed from your dashboard so seekers stop calling.
      </Notice>
      <div className="flex flex-wrap gap-2">
        <ButtonLink href={`/property/${result.listingId}`}>View the listing</ButtonLink>
        <ButtonLink href="/dashboard/listings" variant="secondary">
          My listings
        </ButtonLink>
      </div>
    </div>
  );
}
