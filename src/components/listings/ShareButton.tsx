"use client";

import { Button, Icon, useToast } from "@/components/ui";

/** Copy the listing link (USER-04). Works without the clipboard API as a fallback. */
export function ShareButton({ url }: { url: string }) {
  const { show } = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      show("Link copied. Send it to anyone.", "success");
    } catch {
      show("Copy did not work. Select the address bar and copy from there.", "error");
    }
  }

  return (
    <Button type="button" variant="secondary" size="sm" onClick={copy}>
      <Icon name="share" size={16} />
      Share
    </Button>
  );
}
