import type { Metadata } from "next";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { site } from "@/config/site";
import { becomeOwnerAction, createDraftAction } from "@/app/actions/listings";
import { Button } from "@/components/ui";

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
      <div className="flex max-w-[560px] flex-col gap-5 py-2">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">Owner area</p>
          <h1 className="mt-1 text-3xl">Post a property</h1>
        </div>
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
    <div className="flex max-w-[560px] flex-col gap-5 py-2">
      <div>
        <p className="text-[11px] font-semibold tracking-[0.18em] text-clay uppercase">Owner area</p>
        <h1 className="mt-1 text-3xl">Post a property</h1>
        <p className="mt-1.5 text-sm text-ink-soft">
          First two choices, then a step-by-step form. Your work saves as a draft.
        </p>
      </div>

      <form
        action={createDraftAction}
        className="flex flex-col gap-5 rounded-[var(--radius-md)] border border-line bg-surface p-5 shadow-[var(--shadow-card)]"
      >
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-ink">Selling or renting out?</legend>
          <div className="flex gap-6">
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="transactionType" value="BUY" defaultChecked className="accent-brand" />
              Sell
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="radio" name="transactionType" value="RENT" className="accent-brand" />
              Rent out
            </label>
          </div>
        </fieldset>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="propertyTypeId" className="text-sm font-medium text-ink">
            Property type
          </label>
          <select
            id="propertyTypeId"
            name="propertyTypeId"
            className="h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-3 text-[15px] text-ink"
          >
            {propertyTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>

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
