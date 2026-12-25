"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Globe, Inbox, Search, SearchX, X } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { API_BASE } from "@/lib/config";
import { clearToken } from "@/lib/auth";

interface PublicBrain {
  userId: string;
  brainName: string;
  hash: string;
}

type SearchMode = "name" | "id";
interface ActiveSearch {
  mode: SearchMode;
  term: string;
}

export default function PublicVault() {
  //@ts-ignore
  const [render, reRender] = useState(false);
  const [users, setUsers] = useState<PublicBrain[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [mode, setMode] = useState<SearchMode>("name");
  const [term, setTerm] = useState("");
  const [searched, setSearched] = useState<ActiveSearch | null>(null); // what the shown results are for
  const router = useRouter();

  // Searches as the user types. An empty box lists every public brain.
  useEffect(() => {
    const trimmed = term.trim();
    const controller = new AbortController(); // drops answers for text that has since changed
    const timer = setTimeout(
      async () => {
        try {
          const { data } = await axios.get<PublicBrain[]>(`${API_BASE}/brain/public`, {
            params: trimmed ? { [mode]: trimmed } : undefined,
            signal: controller.signal,
          });
          setError("");
          setUsers(data);
          setSearched(trimmed ? { mode, term: trimmed } : null);
          setLoaded(true);
        } catch (err) {
          if (axios.isCancel(err)) return;
          console.error(err);
          setError("Error loading Public Vault");
          setLoaded(true);
        }
      },
      trimmed ? 300 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, mode]);

  function handleLogOut() {
    clearToken();
    reRender(true);
    return <div>You have been logged out</div>;
  }

  const noMatch = !error && loaded && searched !== null && users.length === 0;
  const nothingShared = !error && loaded && searched === null && users.length === 0;

  return (
    <div className="min-h-screen bg-page text-ink">
      <Navbar render={handleLogOut} />

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6">
        <div className="mb-8 max-w-2xl">
          <h1 className="text-4xl font-medium tracking-tight">Public Vault</h1>
          <p className="mt-3 text-lg text-ink-soft">
            Brains that people have chosen to share. Open one to browse and search it.
          </p>
        </div>

        <form
          onSubmit={(e) => e.preventDefault()}
          className="mb-8 flex max-w-2xl flex-col gap-3 sm:flex-row"
        >
          <div
            className="flex rounded-full border border-line bg-surface p-1 text-sm"
            role="group"
            aria-label="Search by"
          >
            {(["name", "id"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                aria-pressed={mode === m}
                className={`rounded-full px-4 py-1.5 transition-colors ${
                  mode === m ? "bg-brand-tonal text-brand-on-tonal" : "text-ink-soft hover:bg-tonal"
                }`}
              >
                {m === "name" ? "Name" : "Brain ID"}
              </button>
            ))}
          </div>

          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-soft" />
            <input
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              maxLength={80}
              placeholder={mode === "name" ? "Search by brain name" : "Search by brain ID"}
              aria-label={mode === "name" ? "Brain name" : "Brain ID"}
              className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-10 text-sm outline-none focus:border-brand"
            />
            {(term || searched) && (
              <button
                type="button"
                onClick={() => setTerm("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
              >
                <X className="size-4" />
              </button>
            )}
          </div>
        </form>

        {error && (
          <div className="rounded-2xl bg-danger-tonal px-5 py-4 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        {noMatch && (
          <div className="flex flex-col items-center py-20 text-center" role="status">
            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-tonal text-ink-soft">
              <SearchX className="size-7" />
            </div>
            <p className="text-lg font-medium">No matching brains</p>
            <p className="mt-1 text-sm text-ink-soft">
              No public brain {searched!.mode === "name" ? "name contains" : "ID starts with"} “
              {searched!.term}”. Check the spelling and try again.
            </p>
          </div>
        )}

        {nothingShared && (
          <div className="flex flex-col items-center py-20 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-tonal text-ink-soft">
              <Inbox className="size-7" />
            </div>
            <p className="text-lg font-medium">Nothing shared yet</p>
            <p className="mt-1 text-sm text-ink-soft">Public brains will show up here.</p>
          </div>
        )}

        {searched && users.length > 1 && (
          <p className="mb-4 text-sm text-ink-soft">
            {users.length} brains match “{searched.term}”.
          </p>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {users.map((user) => (
            <button
              type="button"
              key={user.hash}
              onClick={() =>
                router.push(
                  `/brain/${user.hash}?name=${encodeURIComponent(user.brainName?.trim() ?? "")}`,
                )
              }
              className="group flex flex-col items-start rounded-3xl border border-line bg-surface p-6 text-left transition-colors hover:bg-tonal"
            >
              <span className="mb-5 flex size-11 items-center justify-center rounded-full bg-brand-tonal text-brand-on-tonal">
                <Globe className="size-5" />
              </span>
              <h2 className="w-full truncate text-lg font-medium">
                {user.brainName?.trim() ? user.brainName : "Anonymous"}
              </h2>
              <p className="mt-1 w-full truncate text-sm text-ink-soft">ID: {user.hash}</p>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
