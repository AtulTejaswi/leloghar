"use client";

import { useState } from "react";
import { Button, Input, Modal, Select } from "@/components/ui";
import { requestVerificationAction } from "@/app/actions/verifications";

const SLOT_OPTIONS = [
  { value: "MORNING", label: "Morning (10 am – 1 pm)" },
  { value: "AFTERNOON", label: "Afternoon (1 pm – 4 pm)" },
  { value: "EVENING", label: "Evening (4 pm – 7 pm)" },
];

/** Owner button that opens a small scheduling form for a free physical visit. */
export function VerificationRequestButton({
  listingId,
  minDate,
  maxDate,
  defaultDate,
}: {
  listingId: string;
  minDate: string;
  maxDate: string;
  defaultDate: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button type="button" size="sm" variant="secondary" onClick={() => setOpen(true)}>
        Request a verification visit
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Request a verification visit"
        footer={
          <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(false)}>
            Cancel
          </Button>
        }
      >
        <form action={requestVerificationAction} className="flex flex-col gap-3">
          <input type="hidden" name="listingId" value={listingId} />
          <Input
            label="Preferred date"
            name="preferredDate"
            type="date"
            required
            min={minDate}
            max={maxDate}
            defaultValue={defaultDate}
          />
          <Select label="Time slot" name="slot" defaultValue="MORNING" options={SLOT_OPTIONS} />
          <p className="text-[13px] text-ink-soft">
            A member of the Leloghar team visits the home in person. It is free during the pilot. If the visit
            goes ahead, the listing can show &ldquo;Physically verified&rdquo; for six months. We never publish
            your flat number or documents.
          </p>
          <div>
            <Button type="submit" size="sm">
              Send visit request
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
