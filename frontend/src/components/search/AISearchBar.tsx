"use client";

import React, { useState } from "react";
import { Search, Loader2, Sparkles, Settings } from "lucide-react";
import { Button } from "../ui/Button";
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
  const [showSearchBar, setShowSearchBar] = useState(false);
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

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const closeResults = () => {
    setShowResults(false);
    setSearchResults([]);
    setAiResponse("");
  };

  const handleAIButtonClick = () => {
    setShowSearchBar(true);
  };

  const handleBackToButton = () => {
    setShowSearchBar(false);
    setSearchQuery("");
    setShowApiKeyInput(false);
  };

  // If search bar is not shown, display only the AI button
  if (!showSearchBar) {
    return (
      <div className="relative">
        <Button
          startIcon={<Sparkles />}
          variant={"primary"}
          text={"AI"}
          onClick={handleAIButtonClick}
          size="sm"
        />
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Main Search Bar */}
      <div className="flex items-center gap-2">
        {/* Back button */}
        <button
          onClick={handleBackToButton}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
          title="Back"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        </button>

        {/* Settings button for API key */}
        <button
          onClick={() => setShowApiKeyInput(!showApiKeyInput)}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-md transition-colors"
          title="AI Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Search Input */}
        <div className="relative">
          <Sparkles className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4" />
          <input
            type="text"
            placeholder="Ask AI about your content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={handleKeyPress}
            className="w-60 pl-9 pr-3 py-4 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-800 focus:border-transparent text-sm"
            autoFocus
          />
        </div>

        {/* Search Button */}
        <button
          onClick={handleSearch}
          disabled={isSearching || !searchQuery.trim()}
          className="px-3 py-2 bg-primary-500 text-white rounded-md hover:bg-primary-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
        >
          {isSearching ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
          <span className="text-sm py-2">AI Search</span>
        </button>
      </div>

      {/* API Key Input Dropdown */}
      {showApiKeyInput && (
        <div className="absolute top-full left-0 mt-2 p-4 bg-white border border-gray-200 rounded-lg shadow-lg z-50 min-w-80">
          <div className="mb-3">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              API Key Configuration
            </label>

            {/* Toggle between default and custom key */}
            <div className="mb-3">
              <label className="inline-flex items-center">
                <input
                  type="radio"
                  name="keyType"
                  checked={!useCustomKey}
                  onChange={() => setUseCustomKey(false)}
                  className="form-radio text-purple-600"
                />
                <span className="ml-2 text-sm text-gray-700">Use default (server) key</span>
              </label>
            </div>

            <div className="mb-3">
              <label className="inline-flex items-center">
                <input
                  type="radio"
                  name="keyType"
                  checked={useCustomKey}
                  onChange={() => setUseCustomKey(true)}
                  className="form-radio text-purple-600"
                />
                <span className="ml-2 text-sm text-gray-700">Use my own API key</span>
              </label>
            </div>
          </div>

          {/* Custom API Key Input */}
          {useCustomKey && (
            <div className="mb-3">
              <input
                type="password"
                placeholder="Enter your Groq API key (gsk_...)"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                Get your API key from{" "}
                <a
                  href="https://console.groq.com/keys"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-purple-600 hover:underline"
                >
                  Groq Console
                </a>
              </p>
            </div>
          )}

          {/* Status indicator */}
          {/* Status indicator */}
          <div className="text-xs text-gray-600">
            {useCustomKey ? (
              apiKey ? (
                <span className="text-green-600">✓ Custom Groq key will be used</span>
              ) : (
                <span className="text-orange-600">⚠ No key entered, server key will be used</span>
              )
            ) : (
              <span className="text-green-600">✓ Using server key</span>
            )}
          </div>
        </div>
      )}

      {/* Results Modal/Overlay */}
      {showResults && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-purple-500" />
                AI Search Results
              </h3>
              <button onClick={closeResults} className="text-gray-400 hover:text-gray-600">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="p-4">
              <div className="mb-4">
                <h4 className="font-medium text-gray-900 mb-2">Search Query: "{searchQuery}"</h4>
              </div>

              {/* Search Results */}
              {searchResults.length > 0 && (
                <div className="mb-6">
                  <h4 className="font-medium text-gray-900 mb-3">Found Content:</h4>
                  <div className="space-y-3">
                    {searchResults.map((result) => (
                      <div key={result._id} className="p-3 border border-gray-200 rounded-lg">
                        <h5 className="font-medium text-gray-900">{result.title}</h5>
                        <p className="text-gray-600 text-sm mt-1">{result.description}</p>
                        {result.type && (
                          <span className="inline-block mt-2 px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                            {result.type}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Response */}
              {(aiResponse || isGeneratingAI) && (
                <div className="p-4 bg-purple-50 border border-purple-200 rounded-lg">
                  <div className="flex items-center gap-2 mb-3">
                    <Sparkles className="w-4 h-4 text-purple-600" />
                    <span className="text-purple-700 font-medium">AI Analysis</span>
                  </div>
                  {isGeneratingAI ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-purple-600" />
                      <span className="text-purple-700">Generating response...</span>
                    </div>
                  ) : (
                    <div className="text-gray-800 whitespace-pre-wrap">{aiResponse}</div>
                  )}
                </div>
              )}

              {searchResults.length === 0 && !isSearching && aiResponse === "" && (
                <div className="text-center py-8 text-gray-500">
                  No results found for "{searchQuery}"
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AISearchBar;
