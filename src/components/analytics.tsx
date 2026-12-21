import Script from "next/script";

/**
 * Privacy-friendly analytics, enabled only when both environment values are set.
 * Example: NEXT_PUBLIC_ANALYTICS_DOMAIN=leloghar.com
 *          NEXT_PUBLIC_ANALYTICS_SRC=https://plausible.io/js/script.js
 */
export function Analytics() {
  const domain = process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN;
  const src = process.env.NEXT_PUBLIC_ANALYTICS_SRC;
  if (!domain || !src) return null;
  return <Script defer data-domain={domain} src={src} strategy="afterInteractive" />;
}
