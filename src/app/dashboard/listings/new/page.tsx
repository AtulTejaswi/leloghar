import type { Metadata } from "next";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { site } from "@/config/site";
import { becomeOwnerAction, createDraftAction } from "@/app/actions/listings";
import { Button, PageHeader, SegmentedControl, Select } from "@/components/ui";

export const metadata: Metadata = { title: "Post a property" };

export default async function NewListingPage() {
  const user = await requireUser();

  const city = await db.city.findUnique({
    where: { name: site.city },
    select: { name: true },
  });

  const propertyTypes = await db.propertyType.findMany({
    where: { residential: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true },
  });

  if (user.role === "SEEKER") {
    return (
      <div className="flex w-full max-w-[680px] flex-col gap-5 py-2">
        <PageHeader eyebrow="Owner area" title="Post a property" />
        <div className="rounded-[var(--radius-md)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
          <p className="text-[15px] text-ink-soft">
            Your account is a seeker account. One account can do both. Switch it on for posting and you can
            still search, save and enquire.
          </p>
          <form action={becomeOwnerAction} className="mt-4">
            <Button type="submit">Start posting</Button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full max-w-[680px] flex-col gap-5 py-2">
      <PageHeader
        eyebrow="Owner area"
        title="Post a property"
        description="First two choices, then a step-by-step form. Your work saves as a draft."
      />

      <form
        action={createDraftAction}
        className="flex flex-col gap-5 rounded-[var(--radius-md)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]"
      >
        <SegmentedControl
          label="Selling or renting out?"
          showLabel
          name="transactionType"
          defaultValue="BUY"
          options={[
            { value: "BUY", label: "Sell" },
            { value: "RENT", label: "Rent out" },
          ]}
        />

        <Select
          label="Property type"
          name="propertyTypeId"
          defaultValue={propertyTypes[0]?.id ?? ""}
          options={propertyTypes.map((type) => ({ value: type.id, label: type.name }))}
        />

        <div className="text-sm">
          <p className="font-medium text-ink">City</p>
          <p className="text-ink-soft">{city?.name ?? site.city}</p>
        </div>

        <div>
          <Button type="submit">Start filling the form</Button>
        </div>
      </form>
    </div>
  );
}
