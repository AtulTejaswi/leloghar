"use client";

import { useState } from "react";
import { Button } from "@/components/ui";

/** Long descriptions start collapsed with a Read more button. */
export function ExpandableText({ text, className = "", limit = 420 }: { text: string; className?: string; limit?: number }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > limit;

  return (
    <div className="flex flex-col items-start gap-2">
      <p className={`${className} ${long && !expanded ? "line-clamp-6" : ""}`}>{text}</p>
      {long ? (
        <Button type="button" variant="link" size="sm" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
          {expanded ? "Read less" : "Read more"}
        </Button>
      ) : null}
    </div>
  );
}
