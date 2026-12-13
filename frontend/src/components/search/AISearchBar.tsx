"use client";

import { getContentType } from "@/lib/contentTypes";
import React, { useState } from "react";
import { Loader2, Search, Settings, Sparkles } from "lucide-react";
import { Button } from "../ui/Button";
import { Modal } from "../ui/Modal";
import { TextField } from "../ui/Field";
import { API_BASE } from "../../lib/config";
import { getToken } from "../../lib/auth";

interface SearchResult {
  _id: string;
  title: string;
  description: string;
  type?: string;
  hash?: string;
}

interface AISearchBarProps {
  hash?: string;
}

const AISearchBar: React.FC<AISearchBarProps> = ({ hash }) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [aiResponse, setAiResponse] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);
  const [open, setOpen] = useState(false);
  const token = getToken();

  const [apiKey, setApiKey] = useState("");
  const [useCustomKey, setUseCustomKey] = useState(false);
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);
  const [showResults, setShowResults] = useState(false);

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setIsGeneratingAI(true);
    setSearchResults([]);
    setAiResponse("");
    setShowResults(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: token || "",
      };
      if (useCustomKey && apiKey.trim()) headers["X-Groq-Api-Key"] = apiKey.trim();

      const res = await fetch(`${API_BASE}/ai/ask`, {
        method: "POST",
        headers,
        body: JSON.stringify({ query: searchQuery, ...(hash?.trim() ? { hash } : {}) }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAiResponse(data.message ?? "Something went wrong. Please try again.");
        return;
      }
      setSearchResults(data.results);
      setAiResponse(data.answer);
    } catch {
      setAiResponse("Network error. Check your connection and try again.");
    } finally {
      setIsSearching(false);
      setIsGeneratingAI(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const handleClose = () => {
    setOpen(false);
    setShowResults(false);
    setSearchResults([]);
    setAiResponse("");
    setShowApiKeyInput(false);
  };

  return (
    <>
      <Button
        startIcon={<Sparkles />}
        variant="secondary"
        text="Ask AI"
        onClick={() => setOpen(true)}
        size="sm"
        hideTextOnMobile
      />

      <Modal
        open={open}
        onClose={handleClose}
        widthClass="max-w-2xl"
        title={
          <>
            <Sparkles className="size-5 text-brand" />
            Ask AI
          </>
        }
        headerActions={
          <button
            type="button"
            onClick={() => setShowApiKeyInput((v) => !v)}
            aria-label="AI settings"
            title="AI settings"
            aria-expanded={showApiKeyInput}
            className="inline-flex size-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-tonal hover:text-ink"
          >
            <Settings className="size-5" />
          </button>
        }
      >
        {/* Query */}
        <div className="flex items-start gap-2">
          <div className="flex-1">
            <TextField
              type="text"
              icon={<Sparkles />}
              placeholder="Ask about your content…"
              aria-label="Ask about your content"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
            />
          </div>
          <Button
            variant="primary"
            size="lg"
           
            onClick={handleSearch}
            disabled={isSearching || !searchQuery.trim()}
            startIcon={isSearching ? <Loader2 className="animate-spin" /> : <Search />}
            text="Search"
          />
        </div>

        {/* API key settings */}
        {showApiKeyInput && (
          <div className="mt-4 rounded-2xl border border-line bg-page p-4">
            <p className="mb-3 text-sm font-medium text-ink">API key</p>

            <label className="mb-2 flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="radio"
                name="keyType"
                checked={!useCustomKey}
                onChange={() => setUseCustomKey(false)}
                className="size-4 accent-[rgb(var(--brand))]"
              />
              Use default (server) key
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="radio"
                name="keyType"
                checked={useCustomKey}
                onChange={() => setUseCustomKey(true)}
                className="size-4 accent-[rgb(var(--brand))]"
              />
              Use my own API key
            </label>

            {useCustomKey && (
              <div className="mt-3">
                <TextField
                  type="password"
                  placeholder="Enter your Groq API key (gsk_...)"
                  aria-label="Groq API key"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  hint={
                    <>
                      Get your API key from{" "}
                      <a
                        href="https://console.groq.com/keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-brand hover:underline"
                      >
                        Groq Console
                      </a>
                    </>
                  }
                />
              </div>
            )}

            <p className="mt-3 text-xs">
              {useCustomKey ? (
                apiKey ? (
                  <span className="text-success">✓ Custom Groq key will be used</span>
                ) : (
                  <span className="text-danger">⚠ No key entered, server key will be used</span>
                )
              ) : (
                <span className="text-success">✓ Using server key</span>
              )}
            </p>
          </div>
        )}

        {/* Results */}
        {showResults && (
          <div className="mt-6 space-y-5">
            {(aiResponse || isGeneratingAI) && (
              <div className="rounded-2xl bg-brand-tonal p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-medium text-brand-on-tonal">
                  <Sparkles className="size-4" />
                  AI Analysis
                </div>
                {isGeneratingAI ? (
                  <div className="flex items-center gap-2 text-sm text-brand-on-tonal">
                    <Loader2 className="size-4 animate-spin" />
                    Generating response…
                  </div>
                ) : (
                  <div className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">
                    {aiResponse}
                  </div>
                )}
              </div>
            )}

            {searchResults.length > 0 && (
              <div>
                <h4 className="mb-2 text-sm font-medium text-ink-soft">Found content</h4>
                <div className="space-y-2">
                  {searchResults.map((result) => (
                    <div key={result._id} className="rounded-2xl border border-line p-4">
                      <h5 className="text-[15px] font-medium text-ink">{result.title}</h5>
                      {result.description && (
                        <p className="mt-1 text-sm text-ink-soft">{result.description}</p>
                      )}
                      {result.type && (
                        <span className="mt-2 inline-block rounded-full bg-tonal px-2.5 py-0.5 text-xs font-medium text-ink-soft">
                          {getContentType(result.type).label}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {searchResults.length === 0 && !isSearching && aiResponse === "" && (
              <div className="py-6 text-center text-sm text-ink-soft">
                No results found for &ldquo;{searchQuery}&rdquo;
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
};

export default AISearchBar;
