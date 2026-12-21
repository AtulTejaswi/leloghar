"use client";

import { useState, type MouseEvent } from "react";
import { photoUrl } from "@/lib/media";

type CarouselPhoto = {
  storageKey: string;
  width?: number | null;
  height?: number | null;
};

/**
 * Small photo carousel for listing cards. Buttons sit above the card's
 * full-card link (z-20) and stop the click from navigating.
 */
export function PhotoCarousel({ photos }: { photos: CarouselPhoto[] }) {
  const [index, setIndex] = useState(0);
  if (photos.length === 0) return null;
  const currentIndex = Math.min(index, photos.length - 1);
  const current = photos[currentIndex];

  function move(event: MouseEvent, direction: 1 | -1) {
    event.preventDefault();
    event.stopPropagation();
    setIndex((value) => (value + direction + photos.length) % photos.length);
  }

  return (
    <div className="relative h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element -- sizes come from our own image service */}
      <img
        src={photoUrl(current.storageKey, "card")}
        alt=""
        width={current.width ?? undefined}
        height={current.height ?? undefined}
        className="aspect-[4/3] h-full w-full object-cover"
        loading="lazy"
      />
      {photos.length > 1 ? (
        <>
          <button
            type="button"
            aria-label="Previous photo"
            onClick={(event) => move(event, -1)}
            className="absolute top-1/2 left-2 z-20 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-ink-deep/70 text-white transition-colors hover:bg-ink-deep"
          >
            <span aria-hidden>‹</span>
          </button>
          <button
            type="button"
            aria-label="Next photo"
            onClick={(event) => move(event, 1)}
            className="absolute top-1/2 right-2 z-20 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-ink-deep/70 text-white transition-colors hover:bg-ink-deep"
          >
            <span aria-hidden>›</span>
          </button>
          <span className="num pointer-events-none absolute right-2 bottom-2 z-20 rounded-full bg-ink-deep/75 px-2 py-0.5 text-[11px] font-medium text-white">
            {currentIndex + 1}/{photos.length}
          </span>
        </>
      ) : null}
    </div>
  );
}
