<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Leloghar</title>
<link rel="stylesheet" href="/_next/css/fonts.css" />
<style>{`body{margin:0;padding:0}html{height:100%}#__next{min-height:100%}`}</style>
</head>
<body>
  <div id="__next">
    <div data-pagefind-ignore></div>
    
    <!-- Saved Searches Page -->
    <div className="min-h-screen bg-gray-50">
      <nav className="border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <svg className="h-6 w-6 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path className="src-current text-brand" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
            <span className="text-2xl font-bold">Leloghar</span>
          </div>
          <div className="flex items-center gap-2">
            <a href="/dashboard" className="text-sm font-medium text-brand hover:text-brand-600">Dashboard</a>
            <a href="/account/enquiries" className="text-sm font-medium text-ink-soft hover:text-ink">Enquiries</a>
            <a href="/account/saved" className="text-sm font-medium text-brand hover:text-brand-600 saved-active">Saved</a>
          </div>
        </div>
      </nav>
      
      <main className="max-w-7xl mx-auto p-4">
        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h1 className="text-3xl font-bold text-ink mb-4">Saved Searches</h1>
          
          {session.user.role !== "SEEKER" && (
            <p className="text-gray-500 text-sm mb-6">
              Only seekers can save searches. Please <a href="/login" className="text-brand hover:text-brand-600">log in</a>.
            </p>
          )}
          
          {session.user.role === "SEEKER" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {/* Saved Search Form */}
              <div className="bg-surface rounded-xl p-5 border border-line">
                <h2 className="text-xl font-semibold text-ink mb-4">Save New Search</h2>
                
                <form className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-ink mb-2">Search Name</label>
                    <input type="text" name="searchTitle" className="w-full rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors" placeholder="e.g., '2 BHK in Pune'" required />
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
                    <label className="block text-sm font-medium text-ink mb-2">Price Range</label>
                    <div className="grid grid-cols-2 gap-2">
                      <input type="number" name="minPrice" className="rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors" placeholder="Min" />
                      <input type="number" name="maxPrice" className="rounded-bg bg-input border border-input px-3 py-2 focus:border-brand focus:outline-none transition-colors" placeholder="Max" />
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
              <div className="bg-surface rounded-xl p-5 border border-line">
                <h2 className="text-xl font-semibold text-ink mb-4">Your Saved Searches</h2>
                
                {savedSearches.length === 0 && (
                  <p className="text-gray-500 text-sm">
                    No saved searches yet. Create one above to get started.
                  </p>
                )}
                
                <ul className="space-y-3">
                  {savedSearches.map((search) => (
                    <li key={search.id} className="flex items-center justify-between p-3 rounded-md bg-white hover:bg-gray-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <svg className="h-5 w-5 text-brand" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path className="src-current text-brand" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                        <span className="text-sm text-ink">{search.name}</span>
                      </div>
                      <div className="text-xs text-gray-500">
                        <span>{search.filters?.locality || 'All areas'}</span>
                        <span>{search.filters?.bhk || 'Any BHK'}</span>
                      </div>
                      <button className="text-xs text-brand underline">Run Search</button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
    
    <!-- Session timeout banner -->
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 text-center text-sm text-gray-400">
      Your session will expire in <span id="session-timer">7</span> days. Re-authenticate to continue.
    </div>
    
    <script>
      // Session timer countdown
      const timerEl = document.getElementById('session-timer');
      let seconds = 7 * 24 * 60 * 60; // 7 days
      
      setInterval(() => {
        const hours = Math.floor((seconds % (3600 * 24)) / 3600);
        const mins = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        
        if (seconds <= 0) {
          timerEl.textContent('Expired');
          clearInterval();
        } else {
          timerEl.textContent(`${hours}h ${mins}m ${secs}s`);
          seconds--;
        }
      }, 1000);
    </script>
  </div>
</body>
</html>