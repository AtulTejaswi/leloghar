/** Quick budget bands for Buy and Rent. Values become minPrice / maxPrice. */
export type BudgetBand = { label: string; min?: number; max?: number };

export const BUDGET_BANDS: Record<"buy" | "rent", BudgetBand[]> = {
  buy: [
    { label: "Any budget" },
    { label: "Under ₹50 L", max: 5_000_000 },
    { label: "₹50 L – ₹1 Cr", min: 5_000_000, max: 10_000_000 },
    { label: "₹1 – 2 Cr", min: 10_000_000, max: 20_000_000 },
    { label: "₹2 Cr +", min: 20_000_000 },
  ],
  rent: [
    { label: "Any budget" },
    { label: "Under ₹15,000", max: 15_000 },
    { label: "₹15,000 – 30,000", min: 15_000, max: 30_000 },
    { label: "₹30,000 – 50,000", min: 30_000, max: 50_000 },
    { label: "₹50,000 +", min: 50_000 },
  ],
};
