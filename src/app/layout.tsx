import type { Metadata } from "next";
import { Figtree, Instrument_Serif, Noto_Sans } from "next/font/google";
import { site } from "@/config/site";
import { appUrl } from "@/lib/app-url";
import { Analytics } from "@/components/analytics";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

// Humanist sans for the interface.
const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
});

// Display serif for headlines and prices. One weight, large sizes only.
const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal"],
  variable: "--font-instrument",
  display: "swap",
});

// Keeps Devanagari readable in the fallback stack.
const notoSans = Noto_Sans({
  subsets: ["latin", "devanagari"],
  weight: ["400", "600"],
  variable: "--font-noto-sans",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(appUrl()),
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s · ${site.name}`,
  },
  description: `Buy and rent homes in ${site.city}. Listings posted by owners and agents, checked by a person.`,
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_IN",
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } }
    : {}),
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${figtree.variable} ${instrumentSerif.variable} ${notoSans.variable} h-full`}
    >
      <body className="flex min-h-full flex-col">
        <ToastProvider>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-sm focus:border focus:border-brand focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:text-brand"
          >
            Skip to main content
          </a>
          <SiteHeader />
          <main id="content" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6">
            {children}
          </main>
          <SiteFooter />
          <Analytics />
        </ToastProvider>
      </body>
    </html>
  );
}
