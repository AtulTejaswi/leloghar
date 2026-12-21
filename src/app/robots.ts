import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/app-url";

export default function robots(): MetadataRoute.Robots {
  const base = appUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/account/",
          "/dashboard/",
          "/admin/",
          "/api/",
          "/login",
          "/signup",
          "/verify",
          "/forgot-password",
          "/reset-password",
          "/unsubscribe/",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
