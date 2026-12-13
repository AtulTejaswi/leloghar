import type { Metadata } from "next";
import { Noto_Sans } from "next/font/google";
import { site } from "@/config/site";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { ToastProvider } from "@/components/ui";
import "./globals.css";

// One sans-serif family with Devanagari support, two weights, per SRS 6.2.
const notoSans = Noto_Sans({
  subsets: ["latin", "devanagari"],
  weight: ["400", "600"],
  variable: "--font-noto-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: `${site.name} — ${site.tagline}`,
    template: `%s · ${site.name}`,
  },
  description: `Buy and rent homes in ${site.city}. Listings posted by owners and agents.`,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${notoSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <ToastProvider>
          <SiteHeader />
          <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6">{children}</main>
          <SiteFooter />
        </ToastProvider>
      </body>
    </html>
  );
}
