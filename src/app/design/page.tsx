"use client";

import { useState } from "react";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Input,
  Modal,
  Pagination,
  PhotoSkeleton,
  Select,
  Skeleton,
  useToast,
} from "@/components/ui";

const colours = [
  { name: "page", value: "#FBF6EE", note: "background" },
  { name: "surface", value: "#FFFDF9" },
  { name: "ink", value: "#1F1B16", note: "15.9:1" },
  { name: "ink-soft", value: "#5A5148", note: "7.2:1" },
  { name: "ink-faint", value: "#6E655A", note: "5.3:1" },
  { name: "brand", value: "#0B4F49", note: "8.8:1 on cream" },
  { name: "brand-soft", value: "#E6EFEC" },
  { name: "accent", value: "#F2B134", note: "ink on it 9.1:1" },
  { name: "accent-dark", value: "#8A5300", note: "5.9:1 as text" },
  { name: "clay", value: "#A4482A", note: "5.5:1 as text" },
  { name: "ink-deep", value: "#14201E" },
  { name: "danger", value: "#B3261E" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-6">
      <h2 className="text-2xl">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(2);
  const { show } = useToast();

  return (
    <div className="flex max-w-[980px] flex-col gap-8 py-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-dark">Reference</p>
        <h1 className="mt-1 text-4xl">Design system</h1>
        <p className="mt-2 max-w-xl text-sm text-ink-soft">
          One warm paper, one deep teal, one marigold. Instrument Serif for headlines and prices,
          Figtree for everything else. Check this page after any token change.
        </p>
      </div>

      <Section title="Colour">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {colours.map((colour) => (
            <li key={colour.name} className="rounded-[var(--radius-sm)] border border-line bg-surface p-2">
              <div className="h-10 w-full rounded-[4px] border border-line-soft" style={{ background: colour.value }} />
              <p className="mt-1.5 text-[12px] font-medium">{colour.name}</p>
              <p className="text-[11px] text-ink-faint">
                {colour.value}
                {colour.note ? ` · ${colour.note}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type">
        <p className="font-display text-5xl leading-none">A home in Pune</p>
        <p className="font-display text-3xl">Section headline, serif</p>
        <p className="text-lg font-medium">Block title, sans</p>
        <p className="max-w-[65ch] text-[15px]">
          Body text is Figtree at 15–16 px with a 1.6 line height. Property facts are scanned, not read,
          so the important numbers sit close together and line up.
        </p>
        <p className="text-[13px] text-ink-soft">Small text, secondary colour, 13 px.</p>
        <p className="num font-display text-4xl">₹1,24,50,000</p>
      </Section>

      <Section title="Shape and depth">
        <div className="flex flex-wrap items-end gap-3">
          {[
            { label: "radius-sm 8", className: "rounded-[var(--radius-sm)]" },
            { label: "radius-md 14", className: "rounded-[var(--radius-md)]" },
            { label: "radius-lg 22", className: "rounded-[var(--radius-lg)]" },
            { label: "pill", className: "rounded-full" },
          ].map((shape) => (
            <div
              key={shape.label}
              className={`flex h-20 w-28 items-center justify-center border border-line bg-surface text-[11px] text-ink-soft ${shape.className}`}
            >
              {shape.label}
            </div>
          ))}
          <div className="flex h-20 w-28 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-[11px] shadow-[var(--shadow-card)]">
            shadow-card
          </div>
          <div className="flex h-20 w-28 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-[11px] shadow-[var(--shadow-lift)]">
            shadow-lift
          </div>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm" variant="secondary">
            Small
          </Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge>Owner</Badge>
          <Badge tone="brand">Published</Badge>
          <Badge tone="warn">Needs changes</Badge>
          <Badge tone="danger">Rejected</Badge>
          <Badge tone="success">Contacted</Badge>
          <Badge tone="accent">Sponsored</Badge>
        </div>
      </Section>

      <Section title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Default" name="demo-default" placeholder="Kothrud" hint="Helper text sits below." />
          <Input label="With error" name="demo-error" defaultValue="abc" error="Enter a 10-digit mobile number" />
          <Select
            label="Select"
            name="demo-select"
            placeholder="Choose a property type"
            options={[
              { value: "apartment", label: "Apartment" },
              { value: "villa", label: "Villa" },
            ]}
          />
          <div className="flex flex-col justify-end gap-2">
            <Checkbox label="Checkbox, checked" name="demo-check" defaultChecked />
            <Checkbox label="Checkbox with error" name="demo-check-error" error="Please accept the terms" />
            <Input label="Disabled" name="demo-disabled" disabled defaultValue="Read only" />
          </div>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-3 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-[13px] text-ink-soft">Flat</p>
            <p className="font-display text-2xl">3 BHK in Baner</p>
          </Card>
          <Card variant="raised" className="p-4">
            <p className="text-[13px] text-ink-soft">Raised</p>
            <p className="font-display text-2xl">2 BHK in Kharadi</p>
          </Card>
          <Card variant="tinted" className="p-4">
            <p className="text-[13px] text-clay">Tinted</p>
            <p className="font-display text-2xl">Plot in Wagholi</p>
          </Card>
        </div>
      </Section>

      <Section title="Loading, empty and paging">
        <div className="grid gap-3 sm:grid-cols-3">
          <PhotoSkeleton />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
        <EmptyState
          title="No homes match these filters"
          description="Remove a filter to see more homes. Nothing is hidden."
          action={
            <Button size="sm" variant="secondary">
              Clear filters
            </Button>
          }
        />
        <Pagination page={page} totalPages={6} buildHref={(next) => `#page-${next}`} />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.min(6, p + 1))}>
            Next
          </Button>
        </div>
      </Section>

      <Section title="Dialog and toast">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open dialog
          </Button>
          <Button variant="secondary" onClick={() => show("Saved to your home.")}>
            Info toast
          </Button>
          <Button variant="secondary" onClick={() => show("Could not upload the photo.", "error")}>
            Error toast
          </Button>
        </div>
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Report this listing"
          footer={
            <>
              <Button size="sm" variant="secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  setModalOpen(false);
                  show("Report sent.");
                }}
              >
                Send report
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink-soft">
            The reason and your note go to the review team. The owner does not see who reported.
          </p>
        </Modal>
      </Section>
    </div>
  );
}
