"use client";

import { filterLabel, matchesFilter } from "@/lib/contentTypes";
import { YouTubeTabs } from "./YouTubeTabs";
import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { Globe } from "lucide-react";

import { Card } from "@/components/ui/Card";
import { BoardLayout, ContentGrid, EmptyState } from "@/components/board/BoardLayout";
import BrainChat from "@/components/board/BrainChat";
import { ItemComments } from "@/components/board/ItemComments";
import { useBrainEngagement } from "@/hooks/useBrainEngagement";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";

export default function PublicBoard({ hash, initialName }: { hash: string; initialName?: string }) {
  const [contentList, setContentList] = useState([]);
  const [brainName, setBrainName] = useState(initialName || "Anonymous");
  const [selectedType, setSelectedType] = useState("All Content");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [chatEnabled, setChatEnabled] = useState(false);
  const [loadError, setLoadError] = useState("");

  // Prevent double-fetch in dev caused by React.StrictMode
  const hasFetched = useRef(false);

  // Check if screen is mobile size
  useEffect(() => {
    const checkScreenSize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      // Auto-hide sidebar on mobile
      if (mobile && sidebarOpen) {
        setSidebarOpen(false);
      }
      // Auto-show sidebar on desktop if it was hidden due to mobile
      if (!mobile && !sidebarOpen) {
        setSidebarOpen(true);
      }
    };

    checkScreenSize();
    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  const fetchPublicContent = async () => {
    try {
      // "Shared" brains need to know who is asking; public ones ignore the token.
      const { data } = await axios.get<any>(`${API_BASE}/brain/${hash}`, {
        headers: { Authorization: getToken() || "" },
      });
      setIsShared(data.visibility === "shared");
      setChatEnabled(data.chatEnabled === true);
      setContentList(data.content || []);
      if (data.brainName?.trim()) {
        setBrainName(data.brainName.trim());
      }
    } catch (error) {
      setLoadError(
        (axios.isAxiosError(error) && error.response?.data?.message) || "Error loading this brain",
      );
    }
  };

  useEffect(() => {
    if (process.env.NODE_ENV === "development" && hasFetched.current) return;

    fetchPublicContent();
    hasFetched.current = true;
  }, [hash]);

  const handleSidebarSelect = (title: string) => {
    setSelectedType(title);
    // Close sidebar on mobile after selection
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  const handleSearchResults = (results: any) => {
    setSearchResults(results);
    setIsSearchActive(true);
  };

  // Handle search clear
  const handleClearSearch = () => {
    setSearchResults([]);
    setIsSearchActive(false);
  };

  // Get the content to display based on search state
  const getDisplayContent = () => {
    if (isSearchActive && searchResults.length > 0) {
      return searchResults;
    } else if (isSearchActive && searchResults.length === 0) {
      return [];
    } else {
      return selectedType === "All Content"
        ? contentList
        : contentList.filter((item: any) => matchesFilter(item, selectedType));
    }
  };

  const displayContent = getDisplayContent();
  const engagement = useBrainEngagement(hash, chatEnabled && !loadError);

  return (
    <>
      <BoardLayout
        selected={selectedType}
        onSelect={handleSidebarSelect}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        title={brainName}
        count={displayContent.length}
        isSearchActive={isSearchActive}
        onSearchResults={handleSearchResults}
        onClearSearch={handleClearSearch}
        hash={hash}
        chips={
          <>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-tonal px-3 py-1 text-xs font-medium text-brand-on-tonal">
              <Globe className="size-3.5" />
              {isShared ? "Shared with you" : "Public vault"}
            </span>
            {selectedType !== "All Content" && !isSearchActive && (
              <span className="rounded-full bg-tonal px-3 py-1 text-xs font-medium text-ink-soft">
                Showing: {filterLabel(selectedType)}
              </span>
            )}
          </>
        }
      >
        {!isSearchActive && <YouTubeTabs selected={selectedType} onSelect={setSelectedType} />}
        {displayContent.length === 0 ? (
          <EmptyState
            title={loadError || "No content found"}
            subtitle={
              loadError
                ? "Check the link, or log in with an account it was shared with."
                : isSearchActive
                  ? "No search results found. Try adjusting your search terms."
                  : selectedType === "All Content"
                    ? "This vault is empty."
                    : `No ${filterLabel(selectedType)} content found in this vault.`
            }
          />
        ) : (
          <ContentGrid>
            {displayContent.map((item: any) => (
              // Read-only: no onEdit / onDelete on the public board
              <Card key={item._id.toString()} item={item} engagement={engagement.forItem(item)} />
            ))}
          </ContentGrid>
        )}
      </BoardLayout>
      {chatEnabled && <BrainChat hash={hash} brainName={brainName} />}
      {engagement.commenting && (
        <ItemComments
          key={engagement.commenting.id}
          hash={hash}
          contentId={engagement.commenting.id}
          itemTitle={engagement.commenting.title}
          onClose={engagement.closeComments}
          onCountChange={(delta) => engagement.commentsChanged(engagement.commenting!.id, delta)}
        />
      )}
    </>
  );
}
