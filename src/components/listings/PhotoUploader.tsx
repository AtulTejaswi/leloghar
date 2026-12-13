"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui";

export type UploadedPhoto = {
  id: string;
  url: string;
  thumbUrl: string;
};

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
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled}
          onChange={(event) => void onFiles(event.target.files)}
          className="block w-full max-w-md text-sm text-ink-soft file:mr-3 file:rounded-sm file:border file:border-line file:bg-surface file:px-3 file:py-1.5 file:text-sm file:text-ink"
        />
        {busy > 0 ? <span className="text-sm text-ink-soft">Uploading {busy}…</span> : null}
      </div>
      <p className="text-[13px] text-ink-soft">
        Up to 15 photos, 8 MB each. JPEG, PNG or WebP. The first photo is the cover. Location data is
        removed on upload.
      </p>

      {error ? (
        <p role="alert" className="rounded-sm border border-danger bg-[#fdeceb] px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {photos.length === 0 ? (
        <p className="rounded-sm border border-dashed border-line px-3 py-6 text-center text-sm text-ink-soft">
          No photos yet. Listings need at least one photo before you submit.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <li key={photo.id} className="rounded-sm border border-line bg-surface p-2">
              {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
              <img
                src={photo.thumbUrl}
                alt={`Photo ${index + 1}`}
                className="aspect-[4/3] w-full rounded-sm object-cover"
              />
              <div className="mt-2 flex flex-wrap items-center gap-1 text-xs">
                <span className="mr-auto text-ink-faint">{index === 0 ? "Cover" : `#${index + 1}`}</span>
                {index > 0 ? (
                  <button type="button" onClick={() => void move(photo.id, "cover")} className="rounded-sm border border-line px-1.5 py-0.5 hover:border-brand">
                    Cover
                  </button>
                ) : null}
                <button type="button" onClick={() => void move(photo.id, "left")} className="rounded-sm border border-line px-1.5 py-0.5 hover:border-brand" aria-label={`Move photo ${index + 1} left`}>
                  ←
                </button>
                <button type="button" onClick={() => void move(photo.id, "right")} className="rounded-sm border border-line px-1.5 py-0.5 hover:border-brand" aria-label={`Move photo ${index + 1} right`}>
                  →
                </button>
                <button type="button" onClick={() => void remove(photo.id)} className="rounded-sm border border-danger px-1.5 py-0.5 text-danger hover:bg-danger hover:text-white">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <Button type="button" variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={disabled}>
          Add photos
        </Button>
      </div>
    </div>
  );
}
