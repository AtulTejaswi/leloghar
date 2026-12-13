import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Post a property" };

/** The real flow lives under /dashboard. This short URL is what the header links to. */
export default function PostPage() {
  redirect("/dashboard/listings/new");
}
