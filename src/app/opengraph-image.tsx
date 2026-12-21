import { ImageResponse } from "next/og";
import { site } from "@/config/site";

export const alt = `${site.name} — ${site.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px",
          background: "#f7f3ec",
          color: "#1f1a17",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <span
            style={{
              fontSize: 28,
              letterSpacing: "0.18em",
              textTransform: "uppercase",
              color: "#a45a2a",
            }}
          >
            Pune real estate
          </span>
          <span style={{ fontSize: 104, fontWeight: 700, lineHeight: 1 }}>{site.name}</span>
          <span style={{ fontSize: 40, color: "#5c5148" }}>{site.tagline}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: "#5c5148" }}>
          <span>Every listing reviewed by a person</span>
          <span>Free owner contact</span>
        </div>
      </div>
    ),
    size,
  );
}
