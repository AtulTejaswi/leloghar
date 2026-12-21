import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth/require";
import { db } from "@/server/db";
import { LEAD_STATUSES, isLeadStatus, leadStatusLabel, leadTone } from "@/server/leads";
import {
  addLeadNoteAction,
  confirmEnquiryAction,
  updateEnquiryStatusAction,
} from "@/app/actions/leads";
import {
  ENQUIRY_KIND_BADGE,
  ENQUIRY_SLOT_LABEL,
  slotLabel,
} from "@/lib/contact";
import {
  Badge,
  Button,
  ButtonLink,
  EmptyState,
  Icon,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from "@/components/ui";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Enquiries" };

function digitsOnly(phone: string): string {
  return phone.replace(/\D/g, "");
}

/** wa.me needs a country code. Indian numbers are stored as 10 digits, so add 91. */
function whatsappHref(phone: string, name: string, listingTitle: string): string {
  const digits = digitsOnly(phone);
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hello ${name}, this is about your enquiry on Leloghar for "${listingTitle}".`;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

/** The provider inbox (LEAD-03). Two panes on desktop, one page at a time on a phone. */
export default async function LeadsPage({ searchParams }: PageProps<"/dashboard/leads">) {
  const user = await requireUser(["OWNER", "AGENT", "ADMIN"]);
  const params = await searchParams;

  const statusParam = typeof params.status === "string" && isLeadStatus(params.status) ? params.status : null;
  const listingParam = typeof params.listing === "string" ? params.listing : null;
  const selectedParam = typeof params.enquiry === "string" ? params.enquiry : null;

  const enquiries = await db.enquiry.findMany({
    where: { providerId: user.id },
    orderBy: { createdAt: "desc" },
    include: {
      listing: { select: { id: true, title: true } },
      leadNotes: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { name: true } } },
      },
    },
  });

  function href(next: { status?: string | null; listing?: string | null; enquiry?: string | null }): string {
    const search = new URLSearchParams();
    if (next.status) search.set("status", next.status);
    if (next.listing) search.set("listing", next.listing);
    if (next.enquiry) search.set("enquiry", next.enquiry);
    const query = search.toString();
    return `/dashboard/leads${query ? `?${query}` : ""}`;
  }

  // Listings that have at least one enquiry, for the filter select.
  const listingOptions = new Map<string, string>();
  for (const enquiry of enquiries) {
    if (!listingOptions.has(enquiry.listingId)) {
      listingOptions.set(enquiry.listingId, enquiry.listing?.title || "Untitled listing");
    }
  }

  const byListing = listingParam ? enquiries.filter((enquiry) => enquiry.listingId === listingParam) : enquiries;
  const countFor = (status: string | null) =>
    status ? byListing.filter((enquiry) => enquiry.status === status).length : byListing.length;

  const visible = statusParam ? byListing.filter((enquiry) => enquiry.status === statusParam) : byListing;
  const selected = selectedParam ? visible.find((enquiry) => enquiry.id === selectedParam) ?? null : null;

  const statusTabs = [
    { href: href({ listing: listingParam }), label: "All", count: countFor(null), active: statusParam === null },
    ...LEAD_STATUSES.map((status) => ({
      href: href({ status, listing: listingParam }),
      label: leadStatusLabel[status],
      count: countFor(status),
      active: statusParam === status,
    })),
  ];

  const backHref = href({ status: statusParam, listing: listingParam });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Enquiries"
        description="People who wrote about your listings. Newest first. Update the status and keep private notes."
      />

      {enquiries.length === 0 ? (
        <EmptyState
          title="No enquiries yet"
          description="When someone sends an enquiry on your listing, it appears here with their phone number."
          action={
            <Link href="/dashboard/listings" className="text-sm font-medium text-brand hover:underline">
              See your listings
            </Link>
          }
        />
      ) : (
        <>
          <Tabs items={statusTabs} label="Filter enquiries by status" />

          <div className="flex flex-wrap items-end gap-3">
            <form method="get" className="flex flex-wrap items-end gap-2">
              {statusParam ? <input type="hidden" name="status" value={statusParam} /> : null}
              <Select
                label="Filter by listing"
                name="listing"
                defaultValue={listingParam ?? ""}
                placeholder="All listings"
                options={Array.from(listingOptions, ([value, label]) => ({ value, label }))}
                size="sm"
                className="max-w-xs"
              />
              <Button type="submit" variant="secondary" size="sm">
                Filter
              </Button>
            </form>
            {listingParam ? (
              <ButtonLink href={href({ status: statusParam })} variant="link" size="sm">
                Clear listing filter
              </ButtonLink>
            ) : null}
          </div>

          {visible.length === 0 ? (
            <EmptyState
              title="No enquiries match this filter"
              description="Try another status or show all listings."
              action={
                <Link href="/dashboard/leads" className="text-sm font-medium text-brand hover:underline">
                  Clear all filters
                </Link>
              }
            />
          ) : (
            <div className="grid gap-4 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:items-start">
              {/* List pane */}
              <section
                aria-label="Enquiries list"
                className={`flex-col gap-2 ${selected ? "hidden lg:flex" : "flex"}`}
              >
                <ul className="flex flex-col gap-2">
                  {visible.map((enquiry) => {
                    const active = selected?.id === enquiry.id;
                    return (
                      <li key={enquiry.id}>
                        <Link
                          href={href({ status: statusParam, listing: listingParam, enquiry: enquiry.id })}
                          aria-current={active ? "true" : undefined}
                          className={`flex flex-col gap-1.5 rounded-[var(--radius-md)] border p-3 transition-colors ${
                            active
                              ? "border-brand bg-brand-soft/50"
                              : "border-line bg-surface hover:border-brand"
                          }`}
                        >
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium text-ink">{enquiry.name}</span>
                            {enquiry.kind !== "ENQUIRY" ? (
                              <Badge tone="neutral">{ENQUIRY_KIND_BADGE[enquiry.kind]}</Badge>
                            ) : null}
                          </span>
                          <span className="flex flex-wrap items-center justify-between gap-2">
                            <span className="truncate text-[13px] text-ink-soft">
                              {enquiry.listing?.title ?? "Listing"}
                            </span>
                            <Badge tone={leadTone(enquiry.status)}>{leadStatusLabel[enquiry.status]}</Badge>
                          </span>
                          <span className="line-clamp-2 text-[13px] text-ink-faint">{enquiry.message}</span>
                          <span className="num text-[12px] text-ink-faint">{formatDate(enquiry.createdAt)}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Detail pane */}
              <section
                aria-label="Enquiry details"
                className={`flex-col gap-4 rounded-[var(--radius-md)] border border-line bg-surface p-4 ${
                  selected ? "flex" : "hidden lg:flex"
                }`}
              >
                {selected ? (
                  <>
                    <div className="lg:hidden">
                      <Link
                        href={backHref}
                        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-brand hover:underline"
                      >
                        <Icon name="arrow-left" size={16} />
                        All enquiries
                      </Link>
                    </div>

                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className="text-xl">{selected.name}</h2>
                        <p className="mt-0.5 text-[13px] text-ink-soft">
                          About{" "}
                          <Link
                            href={`/dashboard/listings/${selected.listingId}/preview`}
                            className="font-medium text-brand hover:underline"
                          >
                            {selected.listing?.title ?? "your listing"}
                          </Link>{" "}
                          · <span className="num">{formatDate(selected.createdAt)}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={leadTone(selected.status)}>{leadStatusLabel[selected.status]}</Badge>
                        {selected.kind !== "ENQUIRY" ? (
                          <Badge tone="brand">{ENQUIRY_KIND_BADGE[selected.kind]}</Badge>
                        ) : null}
                      </div>
                    </div>

                    {selected.kind !== "ENQUIRY" ? (
                      <div className="flex flex-col gap-2 rounded-[var(--radius-sm)] border border-line bg-brand-soft/40 p-3 text-sm">
                        <p className="font-medium text-ink">
                          {selected.kind === "CALLBACK" ? "Callback requested" : "Visit requested"}
                        </p>
                        <p className="text-ink-soft">
                          {selected.preferredDate
                            ? formatDate(selected.preferredDate)
                            : "Day not given"}
                          {selected.preferredSlot ? ` · ${ENQUIRY_SLOT_LABEL[selected.preferredSlot]}` : ""}
                        </p>
                        {selected.confirmedAt ? (
                          <p className="text-[13px] text-success">
                            Confirmed on {formatDate(selected.confirmedAt)}.
                          </p>
                        ) : (
                          <form action={confirmEnquiryAction}>
                            <input type="hidden" name="enquiryId" value={selected.id} />
                            <Button type="submit" size="sm">
                              {selected.kind === "CALLBACK" ? "Confirm callback" : "Confirm visit"}
                            </Button>
                          </form>
                        )}
                      </div>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2">
                      <ButtonLink href={`tel:${selected.phone}`} variant="secondary" size="sm">
                        <Icon name="phone" size={16} />
                        <span className="num">{selected.phone}</span>
                      </ButtonLink>
                      {selected.consent ? (
                        <ButtonLink
                          href={whatsappHref(
                            selected.phone,
                            selected.name,
                            selected.listing?.title ?? "your listing",
                          )}
                          variant="secondary"
                          size="sm"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Message on WhatsApp
                        </ButtonLink>
                      ) : (
                        <span className="text-[13px] text-ink-soft">
                          This person did not agree to WhatsApp messages.
                        </span>
                      )}
                    </div>

                    <div className="rounded-[var(--radius-sm)] border border-line bg-page p-3 text-sm">
                      <p className="whitespace-pre-line text-ink">{selected.message}</p>
                    </div>

                    <form action={updateEnquiryStatusAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="enquiryId" value={selected.id} />
                      <Select
                        label="Status"
                        name="status"
                        defaultValue={selected.status}
                        options={LEAD_STATUSES.map((status) => ({ value: status, label: leadStatusLabel[status] }))}
                        size="sm"
                        className="min-w-40"
                      />
                      <Button type="submit" variant="secondary" size="sm">
                        Update status
                      </Button>
                    </form>

                    <form action={addLeadNoteAction} className="flex flex-col gap-2">
                      <input type="hidden" name="enquiryId" value={selected.id} />
                      <Textarea
                        label="Add a note"
                        name="note"
                        rows={3}
                        maxLength={2000}
                        placeholder="Only you can see this. Example: called on Tuesday, visit on Saturday."
                      />
                      <div>
                        <Button type="submit" size="sm">
                          Save note
                        </Button>
                      </div>
                    </form>

                    {selected.leadNotes.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        <h2 className="text-sm font-medium text-ink">Private notes</h2>
                        <ul className="flex flex-col divide-y divide-line rounded-[var(--radius-sm)] border border-line">
                          {selected.leadNotes.map((note) => (
                            <li key={note.id} className="px-3 py-2 text-sm">
                              <p className="whitespace-pre-line text-ink">{note.note}</p>
                              <p className="mt-1 text-[12px] text-ink-faint">
                                {note.author?.name ?? "You"} · <span className="num">{formatDate(note.createdAt)}</span>
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="py-6 text-sm text-ink-soft">
                    <p className="font-medium text-ink">Choose an enquiry from the list.</p>
                    <p className="mt-1">You can read the message, call the person and add a private note.</p>
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
