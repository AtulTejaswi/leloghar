"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";

export type UploadedPhoto = {
  id: string;
  url: string;
  thumbUrl: string;
};

const smallButton =
  "inline-flex size-8 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink-soft transition-colors hover:border-brand hover:text-brand disabled:opacity-50";

/**
 * Uploads go straight to the bucket with a signed link, then our server re-encodes
 * the file into three sizes. This component only drives that flow.
 */
export function PhotoUploader({
  listingId,
  initialPhotos,
  disabled,
}: {
  listingId: string;
  initialPhotos: UploadedPhoto[];
  disabled?: boolean;
}) {
  const [photos, setPhotos] = useState<UploadedPhoto[]>(initialPhotos);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function uploadOne(file: File) {
    const presign = await fetch("/api/uploads/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, contentType: file.type, size: file.size }),
    });
    const signed = await presign.json();
    if (!presign.ok) throw new Error(signed.error ?? "Could not start the upload.");

    const put = await fetch(signed.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": file.type },
      body: file,
    });
    if (!put.ok) throw new Error("The upload did not reach storage.");

    const attach = await fetch(`/api/listings/${listingId}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: signed.key, contentType: file.type }),
    });
    const saved = await attach.json();
    if (!attach.ok) throw new Error(saved.error ?? "That photo was rejected.");
    return saved.photo as UploadedPhoto;
  }

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    const list = Array.from(files);
    setBusy((count) => count + list.length);

    for (const file of list) {
      try {
        const photo = await uploadOne(file);
        setPhotos((current) => [...current, photo]);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Upload failed.");
      } finally {
        setBusy((count) => Math.max(0, count - 1));
      }
    }
    if (input.current) input.current.value = "";
  }

  async function move(photoId: string, action: "cover" | "left" | "right") {
    setError(null);
    const res = await fetch(`/api/listings/${listingId}/photos/${photoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (!res.ok) {
      setError("Could not reorder the photos.");
      return;
    }
    const { order } = (await res.json()) as { order: string[] };
    setPhotos((current) =>
      order
        .map((id) => current.find((photo) => photo.id === id))
        .filter((photo): photo is UploadedPhoto => Boolean(photo)),
    );
  }

  async function remove(photoId: string) {
    setError(null);
    const res = await fetch(`/api/listings/${listingId}/photos/${photoId}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Could not remove that photo.");
      return;
    }
    setPhotos((current) => current.filter((photo) => photo.id !== photoId));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <input
          ref={input}
          id="photo-files"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled}
          onChange={(event) => void onFiles(event.target.files)}
          className="sr-only"
        />
        <label
          htmlFor="photo-files"
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed px-5 py-8 text-center transition-colors ${
            disabled
              ? "cursor-not-allowed border-line bg-line-soft/40 text-ink-faint"
              : "border-line bg-page text-ink hover:border-brand hover:bg-brand-soft/40"
          }`}
        >
          <span className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-brand">
            <ImagePlus className="size-5" aria-hidden strokeWidth={1.75} />
          </span>
          <span className="text-sm font-medium">{photos.length === 0 ? "Add photos" : "Add more photos"}</span>
          <span className="text-[13px] text-ink-soft">
            Up to 15 photos, 8 MB each. JPEG, PNG or WebP. The first photo is the cover.
          </span>
          <span className="text-[12px] text-ink-faint">
            {photos.length === 0
              ? "Listings need at least one photo before you submit."
              : "Location data is removed on upload."}
          </span>
        </label>
        {busy > 0 ? (
          <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
            <span aria-hidden className="size-3.5 animate-spin rounded-full border-2 border-brand border-t-transparent" />
            Uploading {busy}…
          </p>
        ) : null}
      </div>

      {error ? (
        <p role="alert" className="rounded-[var(--radius-sm)] border border-danger/40 bg-[#fdeceb] px-3 py-2.5 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {photos.length === 0 ? null : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <li
              key={photo.id}
              className="overflow-hidden rounded-[var(--radius-md)] border border-line bg-surface"
            >
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
                <img
                  src={photo.thumbUrl}
                  alt={`Photo ${index + 1}`}
                  className="aspect-[4/3] w-full object-cover"
                />
                {index === 0 ? (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-accent bg-accent px-2 py-0.5 text-[11px] font-semibold text-[var(--color-ink-deep)]">
                    <Star className="size-3" aria-hidden strokeWidth={2} />
                    Cover
                  </span>
                ) : (
                  <span className="num absolute left-2 top-2 rounded-full bg-[var(--color-ink-deep)]/75 px-2 py-0.5 text-[11px] font-medium text-white">
                    #{index + 1}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1 px-2 py-2">
                {index > 0 ? (
                  <button type="button" onClick={() => void move(photo.id, "cover")} className="mr-auto rounded-[var(--radius-sm)] px-1.5 py-1 text-[12px] font-medium text-brand hover:bg-brand-soft">
                    Make cover
                  </button>
                ) : (
                  <span className="mr-auto text-[12px] text-ink-faint">Cover photo</span>
                )}
                <button
                  type="button"
                  onClick={() => void move(photo.id, "left")}
                  className={smallButton}
                  aria-label={`Move photo ${index + 1} left`}
                >
                  <ArrowLeft className="size-4" aria-hidden strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => void move(photo.id, "right")}
                  className={smallButton}
                  aria-label={`Move photo ${index + 1} right`}
                >
                  <ArrowRight className="size-4" aria-hidden strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => void remove(photo.id)}
                  className={`${smallButton} hover:border-danger hover:text-danger`}
                  aria-label={`Remove photo ${index + 1}`}
                >
                  <Trash2 className="size-4" aria-hidden strokeWidth={1.75} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
