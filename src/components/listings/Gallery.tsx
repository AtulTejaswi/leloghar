"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui";

export type GalleryPhoto = { id: string; src: string; thumb: string; width: number; height: number };

/**
 * Photo gallery: one large 4:3 photo, a swipeable thumbnail strip and a
 * full-screen lightbox (arrow keys, Esc, focus trap). Thumbnails are plain
 * links to ?photo=n, so they still work without JavaScript.
 */
export function Gallery({ photos, title, initialIndex = 0 }: { photos: GalleryPhoto[]; title: string; initialIndex?: number }) {
  const [index, setIndex] = useState(Math.min(Math.max(initialIndex, 0), Math.max(photos.length - 1, 0)));
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);

  function go(step: number) {
    setIndex((current) => (current + step + photos.length) % photos.length);
  }

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    dialog.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      else if (event.key === "ArrowLeft") setIndex((current) => (current - 1 + photos.length) % photos.length);
      else if (event.key === "ArrowRight") setIndex((current) => (current + 1) % photos.length);
      else if (event.key === "Tab") {
        const focusable = dialog.current?.querySelectorAll<HTMLElement>("button");
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open, photos.length]);

  const current = photos[index];
  const roundButton =
    "inline-flex size-11 items-center justify-center rounded-full bg-ink-deep/70 text-white transition-colors hover:bg-ink-deep";

  return (
    <>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Open photo ${index + 1} of ${photos.length} full screen`}
          className="relative block w-full cursor-zoom-in overflow-hidden rounded-[var(--radius-lg)] border border-line bg-line-soft"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
          <img
            src={current.src}
            alt={title || "Property photo"}
            width={current.width}
            height={current.height}
            className="aspect-[4/3] w-full object-cover"
          />
          {photos.length > 1 ? (
            <span className="num absolute bottom-3 right-3 rounded-full bg-ink-deep/80 px-3 py-1 text-[12px] text-white">
              {index + 1} / {photos.length}
            </span>
          ) : null}
        </button>

        {photos.length > 1 ? (
          <ul className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-4 lg:overflow-visible lg:px-0">
            {photos.map((photo, position) => (
              <li key={photo.id} className="w-24 shrink-0 snap-start lg:w-auto">
                <a
                  href={`?photo=${position}`}
                  onClick={(event) => {
                    event.preventDefault();
                    setIndex(position);
                  }}
                  aria-label={`Show photo ${position + 1} of ${photos.length}`}
                  aria-current={position === index ? "true" : undefined}
                  className={`block overflow-hidden rounded-[var(--radius-sm)] border-2 transition-colors ${
                    position === index ? "border-brand" : "border-transparent hover:border-line"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
                  <img
                    src={photo.thumb}
                    alt=""
                    width={photo.width}
                    height={photo.height}
                    className="aspect-[4/3] w-full object-cover"
                    loading="lazy"
                  />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {open ? (
        <div
          ref={dialog}
          role="dialog"
          aria-modal="true"
          aria-label={`Photos of ${title}`}
          tabIndex={-1}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
          className="fixed inset-0 z-50 flex flex-col bg-ink-deep/95 outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
            <p className="num text-sm text-on-dark">
              {index + 1} / {photos.length}
            </p>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close photos"
              className="inline-flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
            >
              <Icon name="close" size={20} />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-4 sm:px-16">
            {photos.length > 1 ? (
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous photo"
                className={`absolute left-2 top-1/2 z-10 -translate-y-1/2 sm:left-4 ${roundButton}`}
              >
                <Icon name="arrow-left" size={20} />
              </button>
            ) : null}
            {/* eslint-disable-next-line @next/next/no-img-element -- our own image service */}
            <img
              key={current.id}
              src={current.src}
              alt={`${title || "Property"} photo ${index + 1}`}
              width={current.width}
              height={current.height}
              className="max-h-full max-w-full rounded-[var(--radius-sm)] object-contain"
            />
            {photos.length > 1 ? (
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next photo"
                className={`absolute right-2 top-1/2 z-10 -translate-y-1/2 sm:right-4 ${roundButton}`}
              >
                <Icon name="arrow-right" size={20} />
              </button>
            ) : null}
          </div>

          <p className="truncate px-4 pb-4 text-center text-sm text-on-dark-soft">{title}</p>
        </div>
      ) : null}
    </>
  );
}
