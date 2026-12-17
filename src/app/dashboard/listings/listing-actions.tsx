"use client";

import { useState } from "react";
import type { ListingStatus } from "@prisma/client";
import { Button, Icon, Menu, Modal, type MenuItem } from "@/components/ui";
import { deleteListingAction, listingStatusAction } from "@/app/actions/listings";

type Confirm = "close" | "delete" | null;

function submitForm(id: string) {
  const form = document.getElementById(id) as HTMLFormElement | null;
  form?.requestSubmit();
}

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

  const items: MenuItem[] = [
    { label: "Edit", href: `/dashboard/listings/${listingId}/edit` },
    { label: "Preview", href: `/dashboard/listings/${listingId}/preview` },
  ];
  if (status === "PUBLISHED") {
    items.push({ label: "Pause", onSelect: () => submitForm(`status-${listingId}-pause`) });
  }
  if (status === "PAUSED") {
    items.push({ label: "Resume", onSelect: () => submitForm(`status-${listingId}-resume`) });
  }
  if (status === "EXPIRED") {
    items.push({ label: "Renew", onSelect: () => submitForm(`status-${listingId}-renew`) });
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
            Actions
            <span className="sr-only"> for {title}</span>
          </>
        }
        items={items}
        align="right"
      />

      {status === "PUBLISHED" ? (
        <form id={`status-${listingId}-pause`} action={listingStatusAction} className="hidden">
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="intent" value="pause" />
        </form>
      ) : null}
      {status === "PAUSED" ? (
        <form id={`status-${listingId}-resume`} action={listingStatusAction} className="hidden">
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="intent" value="resume" />
        </form>
      ) : null}
      {status === "EXPIRED" ? (
        <form id={`status-${listingId}-renew`} action={listingStatusAction} className="hidden">
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="intent" value="renew" />
        </form>
      ) : null}
      {status === "PUBLISHED" || status === "PAUSED" ? (
        <form id={`status-${listingId}-close`} action={listingStatusAction} className="hidden">
          <input type="hidden" name="listingId" value={listingId} />
          <input type="hidden" name="intent" value="close" />
        </form>
      ) : null}
      {status === "DRAFT" ? (
        <form id={`delete-${listingId}`} action={deleteListingAction} className="hidden">
          <input type="hidden" name="listingId" value={listingId} />
        </form>
      ) : null}

      <Modal
        open={confirm === "close"}
        onClose={() => setConfirm(null)}
        title="Mark this home as sold or rented?"
        footer={
          <>
            <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm(null)}>
              Keep it open
            </Button>
            <Button type="submit" form={`status-${listingId}-close`} variant="danger" size="sm">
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
            <Button type="submit" form={`delete-${listingId}`} variant="danger" size="sm">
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
