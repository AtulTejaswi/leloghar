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
  { name: "brand", value: "#0f5c54" },
  { name: "brand-dark", value: "#0b4640" },
  { name: "brand-soft", value: "#e8f0ee" },
  { name: "ink", value: "#23201c" },
  { name: "ink-soft", value: "#5c574f" },
  { name: "line", value: "#ddd8cf" },
  { name: "page", value: "#faf9f7" },
  { name: "danger", value: "#b3261e" },
  { name: "warn", value: "#8a5a00" },
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-6">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [page, setPage] = useState(2);
  const { show } = useToast();

  return (
    <div className="flex max-w-[900px] flex-col gap-8 py-4">
      <div>
        <h1 className="text-2xl">Design system</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Every base component in every state. Use this page to check tokens after any change.
        </p>
      </div>

      <Section title="Colour tokens">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {colours.map((colour) => (
            <li key={colour.name} className="rounded-sm border border-line bg-surface p-2">
              <div className="h-10 w-full rounded-sm border border-line-soft" style={{ background: colour.value }} />
              <p className="mt-1 text-xs text-ink-soft">
                {colour.name} <span className="text-ink-faint">{colour.value}</span>
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Type scale">
        <p className="text-3xl">Page title — 30 px</p>
        <p className="text-2xl">Section title — 24 px</p>
        <p className="text-lg">Block title — 18 px</p>
        <p className="text-[15px]">Body text — 15 px. Property portals are scanned, not read.</p>
        <p className="text-[13px] text-ink-soft">Small text — 13 px, warm grey.</p>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm">Small primary</Button>
          <Button size="sm" variant="secondary">
            Small secondary
          </Button>
        </div>
      </Section>

      <Section title="Badges">
        <div className="flex flex-wrap gap-2">
          <Badge>Owner</Badge>
          <Badge tone="brand">Phone verified</Badge>
          <Badge tone="warn">Needs changes</Badge>
          <Badge tone="danger">Rejected</Badge>
        </div>
      </Section>

      <Section title="Form fields">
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
          <div className="flex flex-col justify-end">
            <Checkbox label="Checkbox, checked" name="demo-check" defaultChecked />
            <Checkbox label="Checkbox with error" name="demo-check-error" error="Please accept the terms" />
            <Input label="Disabled" name="demo-disabled" disabled defaultValue="Read only" />
          </div>
        </div>
      </Section>

      <Section title="Cards">
        <div className="grid gap-3 sm:grid-cols-2">
          <Card className="p-4">
            <p className="text-sm font-medium">3 BHK apartment in Baner</p>
            <p className="text-sm text-ink-soft">₹1,25,00,000 · 1,240 sq ft carpet · 2 days ago</p>
          </Card>
          <Card className="p-4">
            <p className="text-sm font-medium">2 BHK for rent in Kharadi</p>
            <p className="text-sm text-ink-soft">₹28,000 / month · 890 sq ft built-up · today</p>
          </Card>
        </div>
      </Section>

      <Section title="Loading states">
        <div className="grid gap-3 sm:grid-cols-3">
          <PhotoSkeleton />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="flex flex-col gap-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      </Section>

      <Section title="Empty state">
        <EmptyState
          title="No listings match these filters"
          description="Try a wider budget, one fewer bedroom, or a nearby locality."
          action={<Button size="sm" variant="secondary">Clear filters</Button>}
        />
      </Section>

      <Section title="Pagination">
        <Pagination page={page} totalPages={6} buildHref={(next) => `#page-${next}`} />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous page
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.min(6, p + 1))}>
            Next page
          </Button>
        </div>
      </Section>

      <Section title="Dialog and toast">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open dialog
          </Button>
          <Button variant="secondary" onClick={() => show("Listing saved to favourites.")}>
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
              <Button size="sm" onClick={() => { setModalOpen(false); show("Report sent."); }}>
                Send report
              </Button>
            </>
          }
        >
          <p className="text-sm text-ink-soft">
            Reason and a short comment go to the moderation team. The owner does not see who reported.
          </p>
        </Modal>
      </Section>
    </div>
  );
}
