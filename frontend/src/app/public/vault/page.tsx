"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { Globe, Inbox } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { API_BASE } from "@/lib/config";
import { clearToken } from "@/lib/auth";

interface PublicBrain {
  userId: string;
  brainName: string;
  hash: string;
}

export default function PublicVault() {
  //@ts-ignore
  const [render, reRender] = useState(false);
  const [users, setUsers] = useState<PublicBrain[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);
  const router = useRouter();

  // Fetch all public brains on page load
  const fetchPublicBrains = async () => {
    try {
      const { data } = await axios.get<PublicBrain[]>(`${API_BASE}/brain/public`);
      setUsers(data);
    } catch (err) {
      console.error(err);
      setError("Error loading Public Vault");
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    fetchPublicBrains();
  }, []);

  function handleLogOut() {
    clearToken();
    reRender(true);
    return <div>You have been logged out</div>;
  }

  return (
    <div className="min-h-screen bg-page text-ink">
      <Navbar render={handleLogOut} />

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-28 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <h1 className="text-4xl font-medium tracking-tight">Public Vault</h1>
          <p className="mt-3 text-lg text-ink-soft">
            Brains that people have chosen to share. Open one to browse and search it.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-danger-tonal px-5 py-4 text-sm text-danger" role="alert">
            {error}
          </div>
        )}

        {!error && loaded && users.length === 0 && (
          <div className="flex flex-col items-center py-20 text-center">
            <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-tonal text-ink-soft">
              <Inbox className="size-7" />
            </div>
            <p className="text-lg font-medium">Nothing shared yet</p>
            <p className="mt-1 text-sm text-ink-soft">Public brains will show up here.</p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {users.map((user, idx) => (
            <button
              type="button"
              key={idx}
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
              <p className="mt-1 w-full truncate text-sm text-ink-soft">{user.hash}</p>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
