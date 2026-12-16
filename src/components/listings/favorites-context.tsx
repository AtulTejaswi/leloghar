"use client";

import { createContext, useContext } from "react";

export type FavoriteListContextValue = {
  onChange: (listingId: string, favorited: boolean) => void;
};

/** Lists that hide a card when it is removed can listen here for the heart button. */
const FavoriteListContext = createContext<FavoriteListContextValue | null>(null);

export const FavoriteListProvider = FavoriteListContext.Provider;

export function useFavoriteList() {
  return useContext(FavoriteListContext);
}
