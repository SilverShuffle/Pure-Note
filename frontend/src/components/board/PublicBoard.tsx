"use client";

import { useEffect, useState, useRef } from "react";
import axios from "axios";
import { Globe } from "lucide-react";

import { Card } from "@/components/ui/Card";
import { NotesIcon } from "@/icons/NotesIcon";
import { TwitterIcon } from "@/icons/TwitterIcon";
import { YoutubeIcon } from "@/icons/YoutubeIcon";
import { InstaIcon } from "@/icons/InstaIcon";
import { LinkIcon } from "@/icons/LinkIcon";
import { MusicIcon } from "@/icons/MusicIcon";
import { BoardLayout, ContentGrid, EmptyState } from "@/components/board/BoardLayout";
import { API_BASE } from "@/lib/config";

export default function PublicBoard({ hash, initialName }: { hash: string; initialName?: string }) {
  const [contentList, setContentList] = useState([]);
  const [brainName, setBrainName] = useState(initialName || "Anonymous");
  const [selectedType, setSelectedType] = useState("All Content");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchActive, setIsSearchActive] = useState(false);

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
      const { data } = await axios.get<any>(`${API_BASE}/brain/${hash}`);
      setContentList(data.content || []);
      if (data.brainName?.trim()) {
        setBrainName(data.brainName.trim());
      }
    } catch (error) {
      alert("Error loading public content");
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
        : contentList.filter((item: any) => item.type === selectedType);
    }
  };

  const displayContent = getDisplayContent();

  const getIcon = (type: string) => {
    switch (type) {
      case "Youtube":
        return <YoutubeIcon size="md" />;
      case "Twitter":
        return <TwitterIcon size="md" />;
      case "Instagram":
        return <InstaIcon size="md" />;
      case "Notes":
        return <NotesIcon size="md" />;
      case "Link":
        return <LinkIcon size="md" />;
      case "Music":
        return <MusicIcon size="md" />;
    }
  };

  return (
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
            Public vault
          </span>
          {selectedType !== "All Content" && !isSearchActive && (
            <span className="rounded-full bg-tonal px-3 py-1 text-xs font-medium text-ink-soft">
              Showing: {selectedType}
            </span>
          )}
        </>
      }
    >
      {displayContent.length === 0 ? (
        <EmptyState
          title="No content found"
          subtitle={
            isSearchActive
              ? "No search results found. Try adjusting your search terms."
              : selectedType === "All Content"
                ? "This public vault is empty or content is not available."
                : `No ${selectedType.toLowerCase()} content found in this vault.`
          }
        />
      ) : (
        <ContentGrid>
          {displayContent.map(
            (item: any) =>
              item.link && (
                <Card
                  key={item._id.toString()}
                  startIcon={getIcon(item.type)}
                  title={item.title}
                  type={item.type}
                  link={item.link}
                  description={item.description}
                  // No delete functionality for public board
                />
              ),
          )}
        </ContentGrid>
      )}
    </BoardLayout>
  );
}
