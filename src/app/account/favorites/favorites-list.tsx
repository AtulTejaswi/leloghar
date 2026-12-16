"use client";

import { useState, type ReactNode } from "react";
import { ButtonLink, EmptyState } from "@/components/ui";
import { FavoriteListProvider } from "@/components/listings/favorites-context";

/**
 * Saved homes grid. Cards are rendered on the server and passed in as nodes;
 * removing a home hides its card at once, and Undo in the toast brings it back.
 */
export function FavoritesList({ items }: { items: { id: string; node: ReactNode }[] }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const visibleCount = items.length - items.filter((item) => hidden.has(item.id)).length;

  if (visibleCount === 0) {
    return (
      <EmptyState
        title="No saved homes yet"
        description="Use the heart on any listing to keep it here."
        action={
          <ButtonLink href="/search?type=buy" variant="secondary">
            Search homes
          </ButtonLink>
        }
      />
    );
  }

  return (
    <FavoriteListProvider
      value={{
        onChange: (id, favorited) =>
          setHidden((current) => {
            const next = new Set(current);
            if (favorited) next.delete(id);
            else next.add(id);
            return next;
          }),
      }}
    >
      <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className={hidden.has(item.id) ? "hidden" : ""}>
            {item.node}
          </li>
        ))}
      </ul>
    </FavoriteListProvider>
  );
}
