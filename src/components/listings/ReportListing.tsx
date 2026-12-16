"use client";

import { useState } from "react";
import { Button, Icon, Modal, Select, Textarea } from "@/components/ui";
import { reportReasonLabel } from "@/server/listings/labels";
import { reportListingAction } from "@/app/actions/reports";

const reasonOptions = Object.entries(reportReasonLabel).map(([value, label]) => ({ value, label }));

/** Quiet link that opens the report form in a dialog (SRCH-10). */
export function ReportListing({ listingId }: { listingId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-1.5 text-[13px] text-ink-soft underline underline-offset-4 transition-colors hover:text-ink"
      >
        <Icon name="flag" size={16} />
        Report this listing
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title="Report this listing">
        <p className="text-ink-soft">Tell the review team. Reports go to a person, not a bot.</p>
        <form action={reportListingAction} onSubmit={() => setOpen(false)} className="mt-3 flex flex-col gap-3">
          <input type="hidden" name="listingId" value={listingId} />
          <Select
            id="report-reason"
            label="What is wrong?"
            name="reason"
            required
            defaultValue=""
            placeholder="Choose a reason"
            options={reasonOptions}
          />
          <Textarea
            id="report-comment"
            label="More detail (optional)"
            name="comment"
            rows={3}
            maxLength={1000}
            placeholder="For example: the flat is already rented, the owner's phone is wrong."
          />
          <div className="flex justify-end">
            <Button type="submit">Send report</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
