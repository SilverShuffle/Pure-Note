"use client";

import { getContentType } from "@/lib/contentTypes";
import { useState, useCallback, useRef, useEffect } from "react";
import debounce from "lodash/debounce";
import { Loader2, Search, X } from "lucide-react";
import { API_BASE } from "../../lib/config";
import { getToken } from "../../lib/auth";

interface SearchResult {
  _id: string;
  title: string;
  description: string;
  type: string;
  link: string;
  score: number;
}

interface SearchComponentProps {
  onSearchResults: (results: SearchResult[]) => void;
  onClearSearch: () => void;
  hash?: string;
  /** One of the signed-in user's own brains. Ignored when `hash` is set. */
  brainId?: string;
}

export const SearchComponent: React.FC<SearchComponentProps> = ({
  onSearchResults,
  onClearSearch,
  hash = "",
  brainId = "",
}) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const token = getToken();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced function to call the backend
  const fetchResults = useCallback(
    debounce(async (q: string) => {
      if (!q.trim()) {
        setResults([]);
        setIsSearching(false);
        onClearSearch();
        return;
      }

      setIsSearching(true);
      try {
        let queryUrl;
        if (hash && hash.trim() !== "") {
          queryUrl = `${API_BASE}/search?q=${encodeURIComponent(q)}&hash=${hash}&limit=10`;
        } else {
          queryUrl = `${API_BASE}/search?q=${encodeURIComponent(q)}&limit=10${
            brainId ? `&brainId=${encodeURIComponent(brainId)}` : ""
          }`;
        }
        const resp = await fetch(queryUrl, {
          headers: {
            Authorization: token || "",
          },
        });
        const data: SearchResult[] = await resp.json();
        setResults(data);
        setShowDropdown(true);
        onSearchResults(data);
      } catch (err) {
        console.error("Search error:", err);
        setResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 300),
    [token, hash, brainId, onSearchResults, onClearSearch],
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    fetchResults(value);
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    setShowDropdown(false);
    onClearSearch();
  };

  const handleResultClick = (result: SearchResult) => {
    setShowDropdown(false);
    // Optionally set the search query to the selected result's title
    setQuery(result.title);
    // The parent component will handle filtering based on search results
  };

  return (
    <div ref={searchRef} className="relative w-full">
      {/* Search pill */}
      <div className="group relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-soft" />

        <input
          type="text"
          placeholder="Search your content"
          aria-label="Search your content"
          value={query}
          onChange={handleChange}
          className="h-12 w-full rounded-full bg-tonal pl-12 pr-20 text-[15px] text-ink outline-none transition-shadow
                     placeholder:text-ink-soft focus:bg-surface focus:shadow-g2 focus:ring-1 focus:ring-line"
        />

        <div className="absolute inset-y-0 right-2 flex items-center gap-1">
          {isSearching && <Loader2 className="size-4 animate-spin text-brand" />}
          {query && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear search"
              className="inline-flex size-8 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-line/60 hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Results dropdown */}
      {showDropdown && results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 max-h-96 animate-fade overflow-y-auto rounded-2xl border border-line bg-surface py-2 shadow-g3">
          <div className="px-4 py-2 text-xs font-medium text-ink-soft">
            Found {results.length} result{results.length !== 1 ? "s" : ""}
          </div>
          {results.map((item, idx) => (
            <button
              key={`${item._id}-${idx}`}
              type="button"
              onClick={() => handleResultClick(item)}
              className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-tonal"
            >
              <Search className="mt-0.5 size-4 shrink-0 text-ink-soft" />
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-sm font-medium text-ink">{item.title}</h4>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">
                  {item.description || "No description available"}
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="rounded-full bg-tonal px-2 py-0.5 text-xs font-medium text-ink-soft">
                    {getContentType(item.type).label}
                  </span>
                  <span className="text-xs text-ink-soft">
                    Match {(item.score * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* No results message */}
      {showDropdown && query && !isSearching && results.length === 0 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 animate-fade rounded-2xl border border-line bg-surface shadow-g3">
          <div className="px-4 py-6 text-center text-sm text-ink-soft">
            No content found for &ldquo;{query}&rdquo;
          </div>
        </div>
      )}
    </div>
  );
};
