"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Badge,
  Breadcrumb,
  Button,
  ButtonLink,
  Card,
  Checkbox,
  Chip,
  DetailSkeleton,
  EmptyState,
  FilterChip,
  Icon,
  IconButton,
  Input,
  ListingCardSkeleton,
  ListingRowSkeleton,
  Menu,
  Modal,
  Notice,
  NumberInput,
  PageHeader,
  Pagination,
  PhotoSkeleton,
  Radio,
  SegmentedControl,
  Select,
  Sheet,
  Skeleton,
  Switch,
  TBody,
  TD,
  TH,
  THead,
  TR,
  Table,
  TableRowSkeleton,
  Tabs,
  Textarea,
  ToggleChip,
  useToast,
  type IconName,
} from "@/components/ui";

const colours = [
  { name: "page", value: "#FBF6EE", note: "body" },
  { name: "well", value: "#F3ECE0", note: "panels" },
  { name: "surface", value: "#FFFDF9", note: "panels and cards" },
  { name: "ink", value: "#1F1B16", note: "15.9:1" },
  { name: "ink-soft", value: "#5A5148", note: "7.2:1" },
  { name: "ink-faint", value: "#6E655A", note: "5.3:1" },
  { name: "brand", value: "#0B4F49", note: "8.8:1 on the page" },
  { name: "brand-soft", value: "#E6EFEC" },
  { name: "accent", value: "#F2B134", note: "ink on it 9.1:1" },
  { name: "accent-dark", value: "#8A5300", note: "5.9:1 as text" },
  { name: "clay", value: "#A4482A", note: "5.5:1 as text" },
  { name: "ink-deep", value: "#14201E" },
  { name: "success", value: "#1F6B45" },
  { name: "warn", value: "#8A5300" },
  { name: "danger", value: "#B3261E" },
  { name: "info", value: "#1C5D8C" },
];

const iconNames: IconName[] = [
  "bed",
  "bath",
  "maximize",
  "building",
  "heart",
  "search",
  "house",
  "phone",
  "shield",
  "sliders",
  "check",
  "close",
];

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 border-t border-line pt-6">
      <h2 className="text-title">{title}</h2>
      {children}
    </section>
  );
}

export default function DesignPage() {
  const [modalOpen, setModalOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [page, setPage] = useState(2);
  const [empty, setEmpty] = useState(false);
  const { show } = useToast();

  return (
    <div className="flex max-w-[1040px] flex-col gap-8 py-4">
      <PageHeader
        eyebrow="Reference"
        title="Design system"
        description="Warm paper, deep teal, marigold. Instrument Serif for headings and prices, Figtree for text. Check this page after any token change, at 360 px and 1280 px."
        crumbs={<Breadcrumb items={[{ label: "Home", href: "/" }, { label: "Design system" }]} />}
      />

      <Block title="Colour">
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {colours.map((colour) => (
            <li key={colour.name} className="rounded-[var(--radius-sm)] border border-line bg-surface p-2">
              <div className="h-10 w-full rounded-[4px] border border-line-soft" style={{ background: colour.value }} />
              <p className="mt-1.5 text-caption font-medium">{colour.name}</p>
              <p className="num text-[11px] text-ink-faint">
                {colour.value}
                {colour.note ? ` · ${colour.note}` : ""}
              </p>
            </li>
          ))}
        </ul>
        <div className="grid gap-2 sm:grid-cols-4">
          <Notice tone="success">Saved to your home.</Notice>
          <Notice tone="info">Saved searches are ready to run here.</Notice>
          <Notice tone="warn">Price looks high for Baner.</Notice>
          <Notice tone="danger">Could not save this home.</Notice>
        </div>
      </Block>

      <Block title="Type scale">
        <p className="text-display">A home in Pune</p>
        <p className="text-title">Section headline</p>
        <p className="text-heading">Block heading</p>
        <p className="max-w-[65ch] text-body">
          Body text sits at 16 px with a 1.6 line height. Property facts are scanned, not read, so numbers sit
          close together and line up.
        </p>
        <p className="text-small text-ink-soft">Small text for hints and secondary lines.</p>
        <p className="text-caption uppercase tracking-[0.14em] text-clay">Caption and eyebrow</p>
        <p className="num font-display text-4xl">₹1,24,50,000</p>
      </Block>

      <Block title="Icons">
        <ul className="flex flex-wrap gap-3 text-ink">
          {iconNames.map((name) => (
            <li key={name} className="flex flex-col items-center gap-1 text-[11px] text-ink-soft">
              <span className="flex size-10 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface">
                <Icon name={name} size={20} />
              </span>
              {name}
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Buttons">
        <div className="flex flex-wrap items-center gap-2">
          <Button>Primary</Button>
          <Button variant="accent">Accent</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="link">Link button</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Button size="sm" variant="secondary">
            Small
          </Button>
          <Button size="lg">Large</Button>
          <IconButton aria-label="Save this home">
            <Icon name="heart" size={16} />
          </IconButton>
          <ButtonLink href="/search?type=buy" variant="secondary" size="sm">
            Search homes
          </ButtonLink>
        </div>
      </Block>

      <Block title="Fields">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Default" name="demo-default" placeholder="Kothrud" hint="Helper text sits below." />
          <Input
            label="With error"
            name="demo-error"
            defaultValue="abc"
            error="Enter a 10-digit mobile number"
          />
          <Input label="Small with icon" name="demo-search" size="sm" leading={<Icon name="search" size={16} />} placeholder="Search locality" />
          <Select
            label="Select"
            name="demo-select"
            placeholder="Choose a property type"
            options={[
              { value: "apartment", label: "Apartment" },
              { value: "villa", label: "Villa" },
            ]}
          />
          <NumberInput label="Budget" name="demo-budget" prefix="₹" placeholder="2500000" hint="Shown with Indian grouping." />
          <Textarea label="Message" name="demo-message" rows={3} placeholder="Tell the owner what you need." />
          <div className="flex flex-col gap-1">
            <Checkbox label="Checkbox, checked" name="demo-check" defaultChecked />
            <Checkbox label="Checkbox with error" name="demo-check-error" error="Please accept the terms" />
            <Switch label="Email me when a listing matches" name="demo-switch" defaultChecked />
          </div>
          <div className="flex flex-col gap-3">
            <Radio
              label="Contact by"
              name="demo-contact"
              defaultValue="phone"
              options={[
                { value: "phone", label: "Phone call" },
                { value: "message", label: "Message" },
              ]}
            />
            <SegmentedControl
              label="Buy or rent"
              name="demo-type"
              defaultValue="buy"
              options={[
                { value: "buy", label: "Buy" },
                { value: "rent", label: "Rent" },
              ]}
            />
          </div>
        </div>
      </Block>

      <Block title="Chips and badges">
        <div className="flex flex-wrap items-center gap-2">
          <Chip>2 BHK</Chip>
          <Chip tone="brand">Baner</Chip>
          <Chip tone="accent">Under ₹60 L</Chip>
          <FilterChip href="#chips" removeLabel="Remove Baner filter">
            Baner
          </FilterChip>
          <ToggleChip label="Covered parking" name="demo-chip" value="parking" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge preset="owner" />
          <Badge preset="agent" />
          <Badge preset="verified" />
          <Badge preset="new" />
          <Badge preset="sponsored" />
          <Badge tone="brand">Published</Badge>
          <Badge tone="warn">Needs changes</Badge>
          <Badge tone="danger">Rejected</Badge>
          <Badge tone="success">Contacted</Badge>
          <Badge tone="info">Visit planned</Badge>
        </div>
      </Block>

      <Block title="Navigation">
        <Tabs
          label="Demo tabs"
          items={[
            { href: "#tabs", label: "All", active: true, count: 12 },
            { href: "#tabs", label: "Live", count: 5 },
            { href: "#tabs", label: "In review", count: 3 },
          ]}
        />
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Buy", href: "/search?type=buy" },
            { label: "Baner" },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <Menu
            label="Demo menu"
            trigger={<span className="flex items-center gap-2">Rohit Deshpande</span>}
            items={[
              { label: "My listings", href: "#menu" },
              { label: "Enquiries", href: "#menu" },
              { label: "Profile", href: "#menu" },
              { label: "Log out", onSelect: () => show("Logged out.", "info"), danger: true },
            ]}
          />
          <Link href="#menu" className="text-sm text-brand hover:underline">
            Text link
          </Link>
        </div>
      </Block>

      <Block title="Surfaces">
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
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex h-16 w-24 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-caption text-ink-soft">
            radius-sm
          </div>
          <div className="flex h-16 w-24 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-caption text-ink-soft">
            radius-md
          </div>
          <div className="flex h-16 w-24 items-center justify-center rounded-[var(--radius-lg)] border border-line bg-surface text-caption text-ink-soft">
            radius-lg
          </div>
          <div className="flex h-16 w-24 items-center justify-center rounded-[var(--radius-chip)] border border-line bg-surface text-caption text-ink-soft">
            radius-chip
          </div>
          <div className="flex h-16 w-24 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-caption shadow-[var(--shadow-card)]">
            shadow-card
          </div>
          <div className="flex h-16 w-24 items-center justify-center rounded-[var(--radius-md)] border border-line bg-surface text-caption shadow-[var(--shadow-lift)]">
            shadow-lift
          </div>
        </div>
      </Block>

      <Block title="Table">
        <Table>
          <THead>
            <TR>
              <TH>Listing</TH>
              <TH>Price</TH>
              <TH>Status</TH>
            </TR>
          </THead>
          <TBody>
            <TR>
              <TD>2 BHK in Baner</TD>
              <TD className="num">₹28,000</TD>
              <TD>
                <Badge tone="brand">Published</Badge>
              </TD>
            </TR>
            <TableRowSkeleton columns={3} />
          </TBody>
        </Table>
      </Block>

      <Block title="Loading, empty and paging">
        <div className="grid gap-3 sm:grid-cols-3">
          <ListingCardSkeleton />
          <ListingRowSkeleton />
          <div className="flex flex-col gap-2">
            <PhotoSkeleton />
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
          </div>
        </div>
        <DetailSkeleton />
        <EmptyState
          title="No homes match these filters"
          description="Remove a filter to see more homes. Nothing is hidden."
          icon={<Icon name="search" size={20} />}
          action={
            <Button size="sm" variant="secondary">
              Clear filters
            </Button>
          }
          secondaryAction={
            <Link href="#loading" className="text-sm font-medium text-brand hover:underline">
              Post a property
            </Link>
          }
        />
        <Pagination
          page={page}
          totalPages={6}
          total={87}
          pageSize={12}
          buildHref={(next) => `#page-${next}`}
        />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))}>
            Previous
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setPage((p) => Math.min(6, p + 1))}>
            Next
          </Button>
        </div>
      </Block>

      <Block title="Dialog, sheet and toast">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(true)}>
            Open dialog
          </Button>
          <Button variant="secondary" onClick={() => setSheetOpen(true)}>
            Open sheet
          </Button>
          <Button variant="secondary" onClick={() => show("Saved to your home.", "success")}>
            Success toast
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
                  show("Report sent.", "success");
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
        <Sheet
          open={sheetOpen}
          onClose={() => setSheetOpen(false)}
          title="Filters"
          footer={
            <Button size="sm" onClick={() => setSheetOpen(false)}>
              Show homes
            </Button>
          }
        >
          <div className="flex flex-col gap-3">
            <Select
              label="Locality"
              name="demo-sheet-locality"
              placeholder="Anywhere in Pune"
              options={[{ value: "baner", label: "Baner" }]}
            />
            <SegmentedControl
              label="Buy or rent"
              name="demo-sheet-type"
              options={[
                { value: "buy", label: "Buy" },
                { value: "rent", label: "Rent" },
              ]}
            />
          </div>
        </Sheet>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={empty} onChange={(e) => setEmpty(e.target.checked)} className="accent-brand" />
          Toggle empty state (demo)
        </label>
        {empty ? <Notice tone="info">This is a sample info notice.</Notice> : null}
      </Block>
    </div>
  );
}
