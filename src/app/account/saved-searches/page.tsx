import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/server/db";
import { auth } from "@/server/auth";

export const metadata = {
  title: "Saved Searches - Leloghar",
};

export default async function SavedSearchesPage() {
  const session = await auth();

  if (!session?.user?.id) {
    notFound();
  }

  const userId = session.user.id;

  // Get all saved searches for this user
  const savedSearches = await db.savedSearch.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Saved Searches</h1>
      
      {session.user.role !== "SEEKER" && (
        <p className="text-ink-soft">
          Only seekers can save searches. Please <a href="/login" className="text-brand hover:text-brand-600">log in</a>.
        </p>
      )}
      
      {session.user.role === "SEEKER" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Create Saved Search Card */}
          <div className="bg-surface rounded-xl p-5 border border-line">
            <h2 className="text-xl font-semibold text-ink mb-4">Save New Search</h2>
            
            <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Search Name</label>
                <input 
                  type="text" 
                  name="searchTitle" 
                  className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors"
                  placeholder="e.g., '2 BHK in Pune'"
                  required 
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Location</label>
                <select name="location" className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors">
                  <option value="">Any location</option>
                  <option value="pune">Pune</option>
                  <option value="baner">Baner</option>
                  <option value="kothrud">Kothrud</option>
                  <option value="hinjewadi">Hinjewadi</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Transaction Type</label>
                <select name="transaction" className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors">
                  <option value="">Any</option>
                  <option value="rent">Rent</option>
                  <option value="buy">Buy</option>
                </select>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-ink mb-2">Price Range (INR)</label>
                <div className="grid grid-cols-2 gap-2">
                  <input 
                    type="number" 
                    name="minPrice" 
                    className="rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors"
                    placeholder="Min" 
                  />
                  <input 
                    type="number" 
                    name="maxPrice" 
                    className="rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors"
                    placeholder="Max" 
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-ink mb-2">BHK</label>
                <select name="bhk" className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors">
                  <option value="">Any</option>
                  <option value="1">1 BHK</option>
                  <option value="2">2 BHK</option>
                  <option value="3">3 BHK</option>
                  <option value="4">4+ BHK</option>
                </select>
              </div>
              
              <div className="flex gap-3">
                <button type="submit" className="flex-1 bg-brand text-white py-2 rounded-md hover:bg-brand/90 transition-colors">Save Search</button>
                <button type="button" className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-md hover:bg-gray-300 transition-colors">Cancel</button>
              </div>
            </form>
          </div>
          
          {/* Existing Saved Searches */}
          {savedSearches.length > 0 && (
            <div className="bg-surface rounded-xl p-5 border border-line">
              <h3 className="text-lg font-medium text-ink mb-3">Your Saved Searches</h3>
              <ul className="space-y-2">
                {savedSearches.map((search) => (
                  <li key={search.id} className="flex items-center justify-between p-3 rounded-md bg-white hover:bg-gray-50 transition-colors">
                    <div className="flex items-center gap-3">
                      <svg className="h-4 w-4 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path className="src-current text-brand" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                      <span className="text-sm text-ink">{search.name}</span>
                    </div>
                    <div className="text-xs text-gray-500">
                      <span>{search.filters?.locality || 'All areas'}</span>
                      <span>{search.filters?.bhk || 'Any BHK'}</span>
                    </div>
                    <button className="text-xs text-brand underline ml-2">Run Search</button>
                  </li>
                ))}
              </ul>
              {savedSearches.length === 0 && (
                <p className="text-xs text-gray-500">No saved searches yet.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}