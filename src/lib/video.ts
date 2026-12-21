/**
 * Video links are never uploaded or mirrored. We accept only YouTube and Vimeo
 * page URLs from a small allowlist, pull out the public video id, and rebuild
 * a clean embed URL ourselves. Anything else is rejected.
 */

export type VideoEmbed = {
  provider: "youtube" | "vimeo";
  id: string;
  embedUrl: string;
  watchUrl: string;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{6,12}$/;

function clean(value: string | null | undefined): string {
  return (value ?? "").trim();
}

export function parseVideoEmbed(input: string | null | undefined): VideoEmbed | null {
  const raw = clean(input);
  if (!raw || raw.length > 500) return null;

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
    if (!YOUTUBE_ID.test(id)) return null;
    return {
      provider: "youtube",
      id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      watchUrl: `https://www.youtube.com/watch?v=${id}`,
    };
  }
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    let id = "";
    if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
    else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live") {
        id = parts[1] ?? "";
      }
    }
    if (!YOUTUBE_ID.test(id)) return null;
    return {
      provider: "youtube",
      id,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      watchUrl: `https://www.youtube.com/watch?v=${id}`,
    };
  }
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id = host === "player.vimeo.com" && parts[0] === "video" ? (parts[1] ?? "") : (parts[0] ?? "");
    if (!VIMEO_ID.test(id)) return null;
    return {
      provider: "vimeo",
      id,
      embedUrl: `https://player.vimeo.com/video/${id}`,
      watchUrl: `https://vimeo.com/${id}`,
    };
  }
  return null;
}
