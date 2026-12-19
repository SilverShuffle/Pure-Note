"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Plus, Share2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { filterLabel, matchesFilter } from "@/lib/contentTypes";
import { YouTubeTabs } from "@/components/board/YouTubeTabs";
import { CreateContentModal } from "@/components/content/CreateContentModal";
import { CreateShareModal } from "@/components/content/CreateShareModal";
import { BoardLayout, ContentGrid, EmptyState } from "@/components/board/BoardLayout";
import BrainChat from "@/components/board/BrainChat";
import { ItemComments } from "@/components/board/ItemComments";
import { useBrainEngagement } from "@/hooks/useBrainEngagement";
import { UserChip } from "@/components/layout/UserChip";
import { API_BASE } from "@/lib/config";
import { getToken } from "@/lib/auth";
import { PRIVATE_STATUS, type ShareStatus } from "@/lib/brainSharing";
import type { ContentItem } from "@/lib/contentTypes";
import {
  type Collection,
  GENERAL_FILTER,
  collectionFilter,
  isCollectionFilter,
  matchesCollection,
} from "@/lib/collections";

// Modal state: closed, creating, or editing a specific item.
type Editor = { mode: "closed" } | { mode: "create" } | { mode: "edit"; item: ContentItem };

function UserBoard() {
  const [editor, setEditor] = useState<Editor>({ mode: "closed" });
  /** Saved sharing settings; non-null while the Share dialog is open. */
  const [shareStatus, setShareStatus] = useState<ShareStatus | null>(null);
  /** The saved sharing settings, kept up to date so the board knows whether its brain has chat. */
  const [brain, setBrain] = useState<ShareStatus>(PRIVATE_STATUS);
  const [contentList, setContentList] = useState<ContentItem[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedType, setSelectedType] = useState("All Content");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [searchResults, setSearchResults] = useState<ContentItem[]>([]);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const token = getToken();

  useEffect(() => {
    const check = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      setSidebarOpen(!mobile);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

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

  const fetchCollections = async () => {
    try {
      const { data } = await axios.get<Collection[]>(`${API_BASE}/collections`, {
        headers: { Authorization: token },
      });
      setCollections(data);
    } catch {
      // Collections are optional: the board still works (everything lands in General) without them.
    }
  };

  /** Loads the sharing settings; the chat and the like/comment buttons depend on them. */
  const fetchBrain = async () => {
    try {
      const { data } = await axios.get<ShareStatus>(`${API_BASE}/brain/public_OR_private`, {
        headers: { Authorization: token },
      });
      setBrain(data);
      return data;
    } catch {
      // Without it the board simply has no chat; opening Share reports the error.
    }
  };

  useEffect(() => {
    fetchContent();
    fetchCollections();
    fetchBrain();
  }, []);

  const byName = (a: Collection, b: Collection) => a.name.localeCompare(b.name);
  const errorMessage = (e: unknown, fallback: string) =>
    (axios.isAxiosError(e) ? e.response?.data?.message : undefined) || fallback;

  /** Used by the Add/Edit modal's dropdown. Rejects so the dropdown can show the server's message. */
  const createCollection = async (name: string) => {
    const { data } = await axios.post<{ collection: Collection }>(
      `${API_BASE}/collections`,
      { name },
      { headers: { Authorization: token } },
    );
    setCollections((list) => [...list, data.collection].sort(byName));
    return data.collection;
  };

  const collectionsNav = {
    items: collections,
    onCreate: async () => {
      const name = prompt("Name your new collection")?.trim();
      if (!name) return;
      try {
        const created = await createCollection(name);
        setSelectedType(collectionFilter(created._id));
      } catch (e) {
        alert(errorMessage(e, "Collection could not be created"));
      }
    },
    onRename: async (c: Collection) => {
      const name = prompt("Rename collection", c.name)?.trim();
      if (!name || name === c.name) return;
      try {
        const { data } = await axios.put<{ collection: Collection }>(
          `${API_BASE}/collections/${c._id}`,
          { name },
          { headers: { Authorization: token } },
        );
        setCollections((list) =>
          list.map((x) => (x._id === c._id ? data.collection : x)).sort(byName),
        );
      } catch (e) {
        alert(errorMessage(e, "Collection could not be renamed"));
      }
    },
    onDelete: async (c: Collection) => {
      if (
        !confirm(
          `Delete the collection "${c.name}"? Its content is kept and moves to General unless it is in another collection.`,
        )
      )
        return;
      try {
        await axios.delete(`${API_BASE}/collections/${c._id}`, {
          headers: { Authorization: token },
        });
        setCollections((list) => list.filter((x) => x._id !== c._id));
        // Mirror the server: drop the id from items so ones with no collection left show up in General.
        const strip = (list: ContentItem[]) =>
          list.map((i) =>
            i.collections?.includes(c._id)
              ? { ...i, collections: i.collections.filter((id) => id !== c._id) }
              : i,
          );
        setContentList(strip);
        setSearchResults(strip);
        setSelectedType((cur) => (cur === collectionFilter(c._id) ? "All Content" : cur));
      } catch (e) {
        alert(errorMessage(e, "Collection could not be deleted"));
      }
    },
  };

  const openShare = async () => {
    try {
      const { data } = await axios.get<ShareStatus>(`${API_BASE}/brain/public_OR_private`, {
        headers: { Authorization: token },
      });
      setBrain(data);
      setShareStatus(data);
    } catch {
      alert("Error loading sharing settings");
    }
  };

  /** Called after every successful change in the Share dialog. */
  const handleShareUpdate = (status: ShareStatus) => {
    setShareStatus(status);
    setBrain(status);
  };

  const deleteContent = async (item: ContentItem) => {
    if (!confirm(`Delete "${item.title}"?`)) return;
    try {
      await axios.delete(`${API_BASE}/deleteContent`, {
        headers: { Authorization: token },
        params: { id: item._id },
      });
      setContentList((list) => list.filter((c) => c._id !== item._id));
      setSearchResults((list) => list.filter((c) => c._id !== item._id));
    } catch {
      alert("Error deleting content");
    }
  };

  /** Edit: patch the item in place (also inside active search results). Create: refetch. */
  const handleSaved = (updated?: ContentItem) => {
    if (!updated) return void fetchContent();
    const patch = (list: ContentItem[]) =>
      list.map((c) => (c._id === updated._id ? { ...c, ...updated } : c));
    setContentList(patch);
    setSearchResults(patch);
  };

  const handleSidebarSelect = (title: string) => {
    setSelectedType(title);
    if (isMobile) setSidebarOpen(false);
  };

  // Chat, likes and comments belong to a brain that is public or shared and has them switched on.
  const brainIsLive = brain.type !== "private" && !!brain.hash && brain.chatEnabled === true;
  const engagement = useBrainEngagement(brain.hash, brainIsLive);

  const inCollectionView = isCollectionFilter(selectedType);
  const viewTitle = !inCollectionView
    ? filterLabel(selectedType)
    : selectedType === GENERAL_FILTER
      ? "General"
      : (collections.find((c) => collectionFilter(c._id) === selectedType)?.name ?? "Collection");

  const displayContent = isSearchActive
    ? searchResults
    : selectedType === "All Content"
      ? contentList
      : inCollectionView
        ? contentList.filter((item) => matchesCollection(item, selectedType))
        : contentList.filter((item) => matchesFilter(item, selectedType));

  const emptyState = isSearchActive
    ? {
        title: "No search results found",
        subtitle: "Try adjusting your search terms or search for different content.",
      }
    : {
        title: "No content found",
        subtitle:
          selectedType === "All Content"
            ? "Start by adding some content to your brain!"
            : inCollectionView
              ? `Nothing in ${viewTitle} yet. Pick it in the Collection dropdown when you add content.`
              : `No ${filterLabel(selectedType)} content found. Try adding some!`,
      };

  return (
    <>
      <BoardLayout
        selected={selectedType}
        onSelect={handleSidebarSelect}
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        isMobile={isMobile}
        title={viewTitle}
        collectionsNav={collectionsNav}
        count={displayContent.length}
        isSearchActive={isSearchActive}
        onSearchResults={(results: ContentItem[]) => {
          setSearchResults(results);
          setIsSearchActive(true);
        }}
        onClearSearch={() => {
          setSearchResults([]);
          setIsSearchActive(false);
        }}
        actions={
          <>
            <Button
              startIcon={<Plus />}
              variant="primary"
              size="sm"
              onClick={() => setEditor({ mode: "create" })}
              text="Add content"
              hideTextOnMobile
            />
            <Button
              startIcon={<Share2 />}
              variant="secondary"
              size="sm"
              onClick={openShare}
              text="Share"
              hideTextOnMobile
            />
            <UserChip />
          </>
        }
      >
        {!isSearchActive && <YouTubeTabs selected={selectedType} onSelect={setSelectedType} />}
        {displayContent.length === 0 ? (
          <EmptyState title={emptyState.title} subtitle={emptyState.subtitle} />
        ) : (
          <ContentGrid>
            {/* Notes/Music have no link, so don't filter on item.link */}
            {displayContent.map((item) => (
              <Card
                key={item._id}
                item={item}
                onEdit={(it) => setEditor({ mode: "edit", item: it })}
                onDelete={deleteContent}
                engagement={engagement.forItem(item)}
              />
            ))}
          </ContentGrid>
        )}
      </BoardLayout>

      {editor.mode !== "closed" && (
        <CreateContentModal
          // key remounts the form so its state resets per item
          key={editor.mode === "edit" ? editor.item._id : "new"}
          open
          initial={editor.mode === "edit" ? editor.item : null}
          onClose={() => setEditor({ mode: "closed" })}
          onSaved={handleSaved}
          collections={collections}
          onCreateCollection={createCollection}
        />
      )}

      {shareStatus && (
        <CreateShareModal
          open
          status={shareStatus}
          onCloseShare={() => setShareStatus(null)}
          onUpdate={handleShareUpdate}
        />
      )}

      {/* The owner sees the chat on the dashboard too, not only after opening the public vault. */}
      {brainIsLive && <BrainChat key={brain.hash} hash={brain.hash} brainName={brain.brainName} />}

      {engagement.commenting && (
        <ItemComments
          key={engagement.commenting.id}
          hash={brain.hash}
          contentId={engagement.commenting.id}
          itemTitle={engagement.commenting.title}
          onClose={engagement.closeComments}
          onCountChange={(delta) => engagement.commentsChanged(engagement.commenting!.id, delta)}
        />
      )}
    </>
  );
}

export default UserBoard;
