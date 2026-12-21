"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Icon, Input, Notice } from "@/components/ui";
import {
  addListingVideoAction,
  deleteListingMediaAction,
  type VideoFormState,
} from "@/app/actions/listing-media";
import { parseVideoEmbed } from "@/lib/video";

export type ListingVideo = { id: string; embedUrl: string };
export type ListingFloorPlan = { id: string; url: string; thumbUrl: string };

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Owner-side media extras (Phase 4.2): allowlisted video links and uploaded
 * floor-plan images. Photos and their cover order stay in PhotoUploader.
 */
export function ListingMediaExtras({
  listingId,
  videos,
  floorPlans,
  disabled,
}: {
  listingId: string;
  videos: ListingVideo[];
  floorPlans: ListingFloorPlan[];
  disabled?: boolean;
}) {
  const router = useRouter();
  const [addState, addAction, addPending] = useActionState(addListingVideoAction, {} as VideoFormState);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function uploadFloorPlan(file: File) {
    setUploadError(null);
    if (!ACCEPTED.includes(file.type)) {
      setUploadError("Use a JPEG, PNG or WebP image for the floor plan.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setUploadError("Each floor plan image must be 8 MB or smaller.");
      return;
    }
    setUploading(true);
    try {
      const presign = await fetch("/api/uploads/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId, contentType: file.type, size: file.size, kind: "FLOOR_PLAN" }),
      });
      const signed = await presign.json();
      if (!presign.ok) throw new Error(signed.error ?? "Could not start the floor plan upload.");

      const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!put.ok) throw new Error("The upload did not reach storage.");

      const attach = await fetch(`/api/listings/${listingId}/photos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: signed.key, contentType: file.type, kind: "FLOOR_PLAN" }),
      });
      const saved = await attach.json();
      if (!attach.ok) throw new Error(saved.error ?? "That floor plan was rejected.");
      router.refresh();
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Could not upload the floor plan.");
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-5 rounded-[var(--radius-md)] border border-line bg-page p-4">
      <div>
        <h3 className="text-base font-medium text-ink">Video tour (optional)</h3>
        <p className="mt-0.5 text-[13px] text-ink-soft">
          Paste a YouTube or Vimeo link. Only those two services are accepted; the video stays on their site.
        </p>
      </div>

      {!disabled ? (
        <form action={addAction} className="flex flex-col gap-2 sm:flex-row sm:items-start">
          <input type="hidden" name="listingId" value={listingId} />
          <div className="flex-1">
            <Input

              label="Video link"
              name="videoUrl"
              type="url"
              inputMode="url"
              placeholder="https://www.youtube.com/watch?v=..."
              error={addState.fieldErrors?.videoUrl}
            />
          </div>
          <div className="flex flex-col gap-1 pt-0 sm:pt-7">
            <Button type="submit" variant="secondary" loading={addPending}>
              Add video
            </Button>
          </div>
        </form>
      ) : null}
      {addState.error ? <Notice tone="danger">{addState.error}</Notice> : null}
      {addState.ok ? <Notice tone="success">Video added.</Notice> : null}

      {videos.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {videos.map((video) => {
            const parsed = parseVideoEmbed(video.embedUrl);
            return (
              <li
                key={video.id}
                className="flex items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {parsed ? (
                    <span className="text-[12px] text-ink-faint">{parsed.provider === "youtube" ? "YouTube" : "Vimeo"} · {parsed.id}</span>
                  ) : (
                    <span className="text-[12px] text-ink-faint">Video link</span>
                  )}
                </span>
                {!disabled ? (
                  <form action={deleteListingMediaAction}>
                    <input type="hidden" name="listingId" value={listingId} />
                    <input type="hidden" name="mediaId" value={video.id} />
                    <Button type="submit" variant="link" size="sm">
                      Remove
                    </Button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="border-t border-line-soft pt-4">
        <h3 className="text-base font-medium text-ink">Floor plans (optional)</h3>
        <p className="mt-0.5 text-[13px] text-ink-soft">
          Upload images of the floor plan. Up to five. They are shown separately from photos.
        </p>

        {!disabled ? (
          <div className="mt-2 flex flex-col gap-1.5">
            <label htmlFor="floor-plan-upload" className="text-small font-medium text-ink">
              Add floor plan image
            </label>
            <input
              ref={fileInput}
              id="floor-plan-upload"
              type="file"
              accept={ACCEPTED.join(",")}
              disabled={uploading}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void uploadFloorPlan(file);
              }}
              className="text-sm text-ink-soft"
            />
            <p className="text-[13px] text-ink-soft">JPEG, PNG or WebP, up to 8 MB each.</p>
            {uploading ? <p className="text-[13px] text-ink-soft">Uploading floor plan…</p> : null}
            {uploadError ? (
              <p role="alert" className="text-[13px] text-danger">
                {uploadError}
              </p>
            ) : null}
          </div>
        ) : null}

        {floorPlans.length > 0 ? (
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {floorPlans.map((plan) => (
              <li key={plan.id} className="overflow-hidden rounded-[var(--radius-sm)] border border-line bg-surface">
                <img src={plan.url} alt="Floor plan" className="aspect-[4/3] w-full object-cover" />
                {!disabled ? (
                  <form action={deleteListingMediaAction} className="border-t border-line-soft p-1 text-center">
                    <input type="hidden" name="listingId" value={listingId} />
                    <input type="hidden" name="mediaId" value={plan.id} />
                    <Button type="submit" variant="link" size="sm">
                      Remove
                    </Button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
