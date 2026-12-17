"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui";

export type UploadedPhoto = {
  id: string;
  url: string;
  thumbUrl: string;
};

const MAX_PHOTOS = 15;
const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

const smallButton =
  "inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] border border-line bg-surface text-ink-soft transition-colors hover:border-brand hover:text-brand disabled:opacity-50";

type UploadProgress = { id: string; name: string; progress: number };

/** Sends one file to the bucket with a signed link and reports upload progress. */
function putWithProgress(url: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 90));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else reject(new Error("The upload did not reach storage."));
    };
    xhr.onerror = () => reject(new Error("The upload did not reach storage."));
    xhr.send(file);
  });
}

/**
 * Uploads go straight to the bucket with a signed link, then our server re-encodes
 * the file into three sizes. This component only drives that flow.
 */
export function PhotoUploader({
  listingId,
  initialPhotos,
  disabled,
  onPhotosChange,
}: {
  listingId: string;
  initialPhotos: UploadedPhoto[];
  disabled?: boolean;
  onPhotosChange?: (photos: UploadedPhoto[]) => void;
}) {
  const [photos, setPhotos] = useState<UploadedPhoto[]>(initialPhotos);
  const photosRef = useRef<UploadedPhoto[]>(initialPhotos);
  const [uploads, setUploads] = useState<UploadProgress[]>([]);
  const activeUploads = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [dragPhotoId, setDragPhotoId] = useState<string | null>(null);
  const [dragTargetId, setDragTargetId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function commit(next: UploadedPhoto[]) {
    photosRef.current = next;
    setPhotos(next);
    onPhotosChange?.(next);
  }

  async function uploadOne(file: File, onProgress: (percent: number) => void): Promise<UploadedPhoto> {
    const presign = await fetch("/api/uploads/presign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ listingId, contentType: file.type, size: file.size }),
    });
    const signed = await presign.json();
    if (!presign.ok) throw new Error(signed.error ?? "Could not start the upload.");

    await putWithProgress(signed.uploadUrl, file, onProgress);
    onProgress(95);

    const attach = await fetch(`/api/listings/${listingId}/photos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: signed.key, contentType: file.type }),
    });
    const saved = await attach.json();
    if (!attach.ok) throw new Error(saved.error ?? "That photo was rejected.");
    return saved.photo as UploadedPhoto;
  }

  async function onFiles(files: FileList | File[] | null) {
    if (!files) return;
    const list = Array.from(files);
    if (list.length === 0) return;

    setError(null);
    const problems: string[] = [];
    const accepted: File[] = [];
    let slots = MAX_PHOTOS - photosRef.current.length - activeUploads.current;

    for (const file of list) {
      if (!ACCEPTED.includes(file.type)) {
        problems.push(`${file.name}: only JPEG, PNG or WebP photos are accepted.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        problems.push(`${file.name}: the file is larger than 8 MB.`);
        continue;
      }
      if (slots <= 0) {
        problems.push(`A listing can have up to ${MAX_PHOTOS} photos.`);
        break;
      }
      slots -= 1;
      accepted.push(file);
    }

    if (problems.length > 0) setError(problems.join(" "));
    if (input.current) input.current.value = "";

    for (const file of accepted) {
      const id = crypto.randomUUID();
      activeUploads.current += 1;
      setUploads((current) => [...current, { id, name: file.name, progress: 0 }]);
      try {
        const photo = await uploadOne(file, (percent) => {
          setUploads((current) => current.map((item) => (item.id === id ? { ...item, progress: percent } : item)));
        });
        commit([...photosRef.current, photo]);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Upload failed.");
      } finally {
        activeUploads.current -= 1;
        setUploads((current) => current.filter((item) => item.id !== id));
      }
    }
  }

  function applyOrder(photoId: string, order: string[]) {
    setError(null);
    return fetch(`/api/listings/${listingId}/photos/${photoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reorder", order }),
    }).then(async (res) => {
      if (!res.ok) {
        setError("Could not reorder the photos.");
        return;
      }
      const saved = (await res.json()) as { order: string[] };
      commit(
        saved.order
          .map((id) => photosRef.current.find((photo) => photo.id === id))
          .filter((photo): photo is UploadedPhoto => Boolean(photo)),
      );
    });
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
    commit(
      order
        .map((id) => photosRef.current.find((photo) => photo.id === id))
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
    commit(photosRef.current.filter((photo) => photo.id !== photoId));
  }

  function dropOn(targetId: string) {
    const dragged = dragPhotoId;
    setDragPhotoId(null);
    setDragTargetId(null);
    if (!dragged || dragged === targetId) return;
    const order = photosRef.current.map((photo) => photo.id);
    const from = order.indexOf(dragged);
    const to = order.indexOf(targetId);
    if (from < 0 || to < 0) return;
    order.splice(from, 1);
    order.splice(to, 0, dragged);
    void applyOrder(dragged, order);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <input ref={input} id="photo-files" type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={disabled}
          onChange={(event) => void onFiles(event.target.files)}
          className="sr-only"
        />
        <label
          htmlFor="photo-files"
          onDragOver={(event) => {
            if (disabled) return;
            if (Array.from(event.dataTransfer.types).includes("Files")) {
              event.preventDefault();
              setDragOver(true);
            }
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(event) => {
            if (disabled) return;
            if (event.dataTransfer.files?.length) {
              event.preventDefault();
              setDragOver(false);
              void onFiles(event.dataTransfer.files);
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border border-dashed px-5 py-8 text-center transition-colors ${
            disabled
              ? "cursor-not-allowed border-line bg-line-soft/40 text-ink-faint"
              : dragOver
                ? "border-brand bg-brand-soft/50 text-ink"
                : "border-line bg-page text-ink hover:border-brand hover:bg-brand-soft/40"
          }`}
        >
          <span className="flex size-10 items-center justify-center rounded-full border border-line bg-surface text-brand">
            <Icon name="image-plus" size={20} />
          </span>
          <span className="text-sm font-medium">
            {dragOver ? "Drop the photos here" : photos.length === 0 ? "Add photos" : "Add more photos"}
          </span>
          <span className="text-[13px] text-ink-soft">
            Drag and drop photos here, or click to choose. Up to 15 photos, 8 MB each. JPEG, PNG or WebP. The first
            photo is the cover.
          </span>
          <span className="text-[12px] text-ink-faint">
            {photos.length === 0
              ? "Listings need at least one photo before you submit."
              : "Location data is removed on upload."}
          </span>
        </label>
        <p className="text-[13px] text-ink-soft">
          Tip: daylight helps. Show the main room from the door, the kitchen and the balcony. Skip screenshots and
          floor plans.
        </p>
      </div>

      {uploads.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {uploads.map((item) => (
            <li key={item.id} className="rounded-[var(--radius-sm)] border border-line bg-surface px-3 py-2">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate text-ink">{item.name}</span>
                <span className="num shrink-0 text-[13px] text-ink-soft">
                  {item.progress >= 95 ? "Saving…" : `Uploading ${item.progress}%`}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-well" aria-hidden>
                <div
                  className="h-full rounded-full bg-brand transition-[width] duration-[var(--duration-fast)]"
                  style={{ width: `${Math.max(4, item.progress)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {error ? (
        <p role="alert" className="rounded-[var(--radius-sm)] border border-danger-border bg-danger-soft px-3 py-2.5 text-sm text-danger">
          {error}
        </p>
      ) : null}

      {photos.length === 0 ? null : (
        <>
          {photos.length > 1 ? (
            <p className="text-[13px] text-ink-soft">Drag a photo onto another to reorder, or use the arrow buttons.</p>
          ) : null}
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {photos.map((photo, index) => (
              <li
                key={photo.id}
                draggable={!disabled}
                onDragStart={(event) => {
                  setDragPhotoId(photo.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", photo.id);
                }}
                onDragOver={(event) => {
                  if (!dragPhotoId) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDragTargetId(photo.id);
                }}
                onDragLeave={() => setDragTargetId((current) => (current === photo.id ? null : current))}
                onDrop={(event) => {
                  if (!dragPhotoId) return;
                  event.preventDefault();
                  event.stopPropagation();
                  dropOn(photo.id);
                }}
                onDragEnd={() => {
                  setDragPhotoId(null);
                  setDragTargetId(null);
                }}
                className={`overflow-hidden rounded-[var(--radius-md)] border bg-surface ${
                  dragTargetId === photo.id && dragPhotoId && dragPhotoId !== photo.id
                    ? "border-brand ring-2 ring-brand/30"
                    : "border-line"
                } ${dragPhotoId === photo.id ? "opacity-60" : ""}`}
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
                  <img
                    src={photo.thumbUrl}
                    alt={`Photo ${index + 1}`}
                    className="aspect-[4/3] w-full object-cover"
                    draggable={false}
                  />
                  {index === 0 ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-accent bg-accent px-2 py-0.5 text-[11px] font-semibold text-ink-deep">
                      <Icon name="star" size={16} />
                      Cover
                    </span>
                  ) : (
                    <span className="num absolute left-2 top-2 rounded-full bg-ink-deep/75 px-2 py-0.5 text-[11px] font-medium text-white">
                      #{index + 1}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1 px-2 py-2">
                  {index > 0 ? (
                    <button
                      type="button"
                      onClick={() => void move(photo.id, "cover")}
                      disabled={disabled}
                      className="mr-auto rounded-[var(--radius-sm)] px-1.5 py-1 text-[12px] font-medium text-brand hover:bg-brand-soft"
                    >
                      Make cover
                    </button>
                  ) : (
                    <span className="mr-auto text-[12px] text-ink-faint">Cover photo</span>
                  )}
                  <button
                    type="button"
                    onClick={() => void move(photo.id, "left")}
                    disabled={disabled || index === 0}
                    className={smallButton}
                    aria-label={`Move photo ${index + 1} left`}
                  >
                    <Icon name="arrow-left" size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void move(photo.id, "right")}
                    disabled={disabled || index === photos.length - 1}
                    className={smallButton}
                    aria-label={`Move photo ${index + 1} right`}
                  >
                    <Icon name="arrow-right" size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void remove(photo.id)}
                    disabled={disabled}
                    className={`${smallButton} hover:border-danger hover:text-danger`}
                    aria-label={`Remove photo ${index + 1}`}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
