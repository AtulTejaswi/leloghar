"use client";

import { useEffect, useRef, useState } from "react";
import type { ListingStatus } from "@prisma/client";
import { Button, Icon, Menu, Modal, type MenuItem } from "@/components/ui";
import { deleteListingAction, listingStatusAction } from "@/app/actions/listings";

type Confirm = "close" | "delete" | null;
type Pending = { kind: "status"; intent: "pause" | "resume" | "renew" | "close" } | { kind: "delete" } | null;

/** Row menu for a listing. Destructive actions ask for a confirmation first. */
export function ListingActions({
  listingId,
  status,
  title,
}: {
  listingId: string;
  status: ListingStatus;
  title: string;
}) {
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [pending, setPending] = useState<Pending>(null);
  const statusForm = useRef<HTMLFormElement>(null);
  const deleteForm = useRef<HTMLFormElement>(null);

  // Submit after the hidden intent input has the new value.
  useEffect(() => {
    if (!pending) return;
    const form = pending.kind === "status" ? statusForm.current : deleteForm.current;
    form?.requestSubmit();
  }, [pending]);

  const items: MenuItem[] = [
    { label: "Edit", href: `/dashboard/listings/${listingId}/edit` },
    { label: "Preview", href: `/dashboard/listings/${listingId}/preview` },
  ];
  if (status === "PUBLISHED") {
    items.push({ label: "Pause", onSelect: () => setPending({ kind: "status", intent: "pause" }) });
  }
  if (status === "PAUSED") {
    items.push({ label: "Resume", onSelect: () => setPending({ kind: "status", intent: "resume" }) });
  }
  if (status === "EXPIRED") {
    items.push({ label: "Renew", onSelect: () => setPending({ kind: "status", intent: "renew" }) });
  }
  if (status === "PUBLISHED") {
    items.push({ label: "Feature this listing", href: `/pricing?listingId=${listingId}` });
  }
  if (status === "PUBLISHED" || status === "PAUSED") {
    items.push({ label: "Mark sold or rented", danger: true, onSelect: () => setConfirm("close") });
  }
  if (status === "DRAFT") {
    items.push({ label: "Delete draft", danger: true, onSelect: () => setConfirm("delete") });
  }

  return (
    <>
      <Menu
        label={`Actions for ${title}`}
        trigger={
          <>
            <span className="sr-only">Actions for {title}</span>
            Actions
          </>
        }
        items={items}
        align="right"
      />

      <form ref={statusForm} action={listingStatusAction} className="hidden">
        <input type="hidden" name="listingId" value={listingId} />
        <input type="hidden" name="intent" value={pending?.kind === "status" ? pending.intent : ""} />
      </form>
      <form ref={deleteForm} action={deleteListingAction} className="hidden">
        <input type="hidden" name="listingId" value={listingId} />
      </form>

      <Modal
        open={confirm === "close"}
        onClose={() => setConfirm(null)}
        title="Mark this home as sold or rented?"
        footer={
          <>
            <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm(null)}>
              Keep it open
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirm(null);
                setPending({ kind: "status", intent: "close" });
              }}
            >
              Mark as closed
            </Button>
          </>
        }
      >
        <p>
          &ldquo;{title}&rdquo; leaves search and the enquiry form closes. You cannot reopen it later. To list
          the home again, post a new one.
        </p>
      </Modal>

      <Modal
        open={confirm === "delete"}
        onClose={() => setConfirm(null)}
        title="Delete this draft?"
        footer={
          <>
            <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm(null)}>
              Keep draft
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirm(null);
                setPending({ kind: "delete" });
              }}
            >
              <Icon name="trash" size={16} />
              Delete draft
            </Button>
          </>
        }
      >
        <p>
          &ldquo;{title}&rdquo; and its photos are removed for good. This cannot be undone.
        </p>
      </Modal>
    </>
  );
}
