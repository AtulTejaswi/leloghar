"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";

type FavoriteButtonProps = {
  listingId: string;
  isFavorited: boolean;
  onToggle: (favorited: boolean) => void;
};

export function FavoriteButton({ listingId, isFavorited, onToggle }: FavoriteButtonProps) {
  const [isHovering, setIsHovering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // Initialize favories state from server on mount
    // In a full implementation, this would fetch from the server
    // using the toggleFavorite server action
  }, [listingId]);

  const handleToggle = async () => {
    setIsSubmitting(true);
    try {
      // Call the server action to toggle favorite
      const response = await fetch("/api/favorites/toggle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ listingId }),
      });
      
      const result = await response.json();
      
      if (result.success) {
        onToggle(result.favorited);
      } else {
        alert("Failed to update favorites. Please try again.");
      }
    } catch (error) {
      alert("Error updating favorites. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <button
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onClick={handleToggle}
      disabled={isSubmitting}
      className={cn(
        "hover:text-brand transition-colors",
        isHovering && "text-brand/90",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
        isFavorited
          ? "text-red-500 fill-red-500"
          : "text-ink/60 fill-current",
        "transition-colors duration-200"
      )}
      aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
    >
      {isSubmitting && (
        <svg className="h-5 w-5 animate-spin text-current" viewBox="0 0 24 24">
          <circle
            cx="12"
            cy="12"
            r="10"
            fill="none"
            strokeWidth="3"
          />
        </svg>
      )}
      {!isSubmitting && isFavorited ? (
        <Heart className="h-5 w-5" />
      ) : (!isSubmitting && !isFavorited ? (
        <HeartBroken className="h-5 w-5" />
      ) : (
        <div className="h-5 w-5" />
      ))}%
    </button>
  );
}