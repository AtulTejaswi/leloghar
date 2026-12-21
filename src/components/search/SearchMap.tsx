"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import type * as Leaflet from "leaflet";

export type MapPin = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  price: string;
  meta?: string;
  href: string;
  featured: boolean;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Leaflet map with OpenStreetMap tiles and price pins. Loaded only on the map view. */
export function SearchMap({ pins }: { pins: MapPin[] }) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let map: Leaflet.Map | null = null;

    (async () => {
      const L = await import("leaflet");
      if (cancelled || !container.current) return;

      map = L.map(container.current, { scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      if (pins.length > 0) {
        const bounds = L.latLngBounds(pins.map((pin) => [pin.lat, pin.lng] as [number, number]));
        map.fitBounds(bounds.pad(0.25), { maxZoom: 14 });
      } else {
        map.setView([18.5204, 73.8567], 11);
      }

      for (const pin of pins) {
        const label = `${pin.featured ? "★ " : ""}${escapeHtml(pin.price)}`;
        const icon = L.divIcon({
          className: "",
          html: `<span style="display:inline-flex;align-items:center;gap:4px;white-space:nowrap;border-radius:999px;background:#1f1a17;color:#fff;padding:4px 9px;font-size:12px;font-weight:600;box-shadow:0 2px 8px rgba(0,0,0,0.25);border:1px solid rgba(255,255,255,0.2)">${label}</span>`,
          iconSize: [96, 28],
          iconAnchor: [48, 14],
          popupAnchor: [0, -14],
        });
        const popup = `
          <div style="min-width:180px;max-width:240px;font-family:inherit">
            <div style="font-weight:600;font-size:13px;line-height:1.35;margin-bottom:4px">${escapeHtml(pin.title)}</div>
            <div style="font-size:13px;margin-bottom:2px">${escapeHtml(pin.price)}</div>
            ${pin.meta ? `<div style="font-size:12px;color:#6b625a;margin-bottom:6px">${escapeHtml(pin.meta)}</div>` : ""}
            <a href="${escapeHtml(pin.href)}" style="font-size:12px;font-weight:600;color:#a45a2a;text-decoration:underline">View home</a>
          </div>`;
        L.marker([pin.lat, pin.lng], { icon, title: pin.title }).addTo(map).bindPopup(popup);
      }
    })();

    return () => {
      cancelled = true;
      if (map) {
        map.remove();
        map = null;
      }
    };
  }, [pins]);

  return (
    <div
      ref={container}
      role="region"
      aria-label="Map of matching homes"
      className="relative z-0 h-[420px] w-full overflow-hidden rounded-[var(--radius-md)] border border-line bg-page sm:h-[520px]"
    />
  );
}
