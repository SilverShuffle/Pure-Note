"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { Plus, Share2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { NotesIcon } from "@/icons/NotesIcon";
import { TwitterIcon } from "@/icons/TwitterIcon";
import { YoutubeIcon } from "@/icons/YoutubeIcon";
import { CreateContentModal } from "@/components/content/CreateContentModal";
import { CreateShareModal } from "@/components/content/CreateShareModal";
import { BoardLayout, ContentGrid, EmptyState } from "@/components/board/BoardLayout";
import { InstaIcon } from "@/icons/InstaIcon";
import { LinkIcon } from "@/icons/LinkIcon";
import { MusicIcon } from "@/icons/MusicIcon";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";

function UserBoard() {
  const [openAddContent, setOpenAddContent] = useState(false);
  const [shareContentType, setShareContentType] = useState<"public" | "private">("private");
  const [openShareContent, setOpenShareContent] = useState(false);
  const [contentList, setContentList] = useState<ContentItem[]>([]);
  const [selectedType, setSelectedType] = useState("All Content");
  const [shareContentHash, setShareContentHash] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const token = getToken();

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

  interface ContentItem {
    _id: string;
    title: string;
    type: "Youtube" | "Twitter" | "Instagram" | "Notes" | "Link" | "Music";
    link: string;
    description?: string;
  }

  const fetchContent = async () => {
    try {
      const { data } = await axios.get<ContentItem[]>(`${API_BASE}/contents`, {
        headers: { Authorization: token },
      });
      setContentList(data);
    } catch {
      alert("Error loading content");
    }
  };

  const checkPublicPrivate = async () => {
    try {
      const { data } = await axios.get<{ type: "public" | "private"; hash: string }>(
        `${API_BASE}/brain/public_OR_private`,
        {
          headers: { Authorization: token },
        },
      );
      setOpenShareContent(true);
      setShareContentType(data.type);
      setShareContentHash(data.hash);
    } catch (e) {
      alert("Error fetching Public or Private");
    }
  };

  useEffect(() => {
    fetchContent();
  }, []);

  const deleteContent = async (id: string) => {
    try {
      await axios.delete(`${API_BASE}/deleteContent`, {
        headers: { Authorization: token },
        params: { id },
      });
      fetchContent();
    } catch {
      alert("Error deleting content");
    }
  };

  const handleSidebarSelect = (title: string) => {
    setSelectedType(title);
    // Close sidebar on mobile after selection
    if (isMobile) {
      setSidebarOpen(false);
    }
  };

  // Handle search results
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
      // When searching, show only search results
      return searchResults;
    } else if (isSearchActive && searchResults.length === 0) {
      // When searching but no results, show empty array
      return [];
    } else {
      // Normal filtering by type
      return selectedType === "All Content"
        ? contentList
        : contentList.filter((item) => item.type === selectedType);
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

  const getEmptyStateMessage = () => {
    if (isSearchActive) {
      return {
        title: "No search results found",
        subtitle: "Try adjusting your search terms or search for different content.",
      };
    }

    return {
      title: "No content found",
      subtitle:
        selectedType === "All Content"
          ? "Start by adding some content to your brain!"
          : `No ${selectedType.toLowerCase()} content found. Try adding some!`,
    };
  };

  const emptyState = getEmptyStateMessage();

  return (
    <>
      <BoardLayout
        selected={selectedType}
        onSelect={handleSidebarSelect}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        title={selectedType}
        count={displayContent.length}
        isSearchActive={isSearchActive}
        onSearchResults={handleSearchResults}
        onClearSearch={handleClearSearch}
        actions={
          <>
            <Button
              startIcon={<Plus />}
              variant="primary"
              size="sm"
              onClick={() => setOpenAddContent(true)}
              text="Add content"
              hideTextOnMobile
            />
            <Button
              startIcon={<Share2 />}
              variant="secondary"
              size="sm"
              onClick={() => checkPublicPrivate()}
              text="Share"
              hideTextOnMobile
            />
          </>
        }
      >
        {displayContent.length === 0 ? (
          <EmptyState title={emptyState.title} subtitle={emptyState.subtitle} />
        ) : (
          <ContentGrid>
            {displayContent.map(
              (item: any) =>
                item.link && (
                  <Card
                    key={item._id.toString()}
                    startIcon={getIcon(item.type)}
                    title={item.title}
                    type={
                      item.type as "Youtube" | "Twitter" | "Instagram" | "Notes" | "Link" | "Music"
                    }
                    link={item.link}
                    description={item.description}
                    onClickDelete={() => deleteContent(item._id)}
                  />
                ),
            )}
          </ContentGrid>
        )}
      </BoardLayout>

      {/* Modals */}
      {openAddContent && (
        <CreateContentModal
          open={openAddContent}
          onClose={() => {
            setOpenAddContent(false);
            fetchContent();
          }}
        />
      )}

      {openShareContent && (
        <CreateShareModal
          open={openShareContent}
          type={shareContentType}
          onCloseShare={() => setOpenShareContent(false)}
          onUpdateType={(newType) => setShareContentType(newType)}
          existingHash={shareContentHash}
        />
      )}
    </>
  );
}

export default UserBoard;
