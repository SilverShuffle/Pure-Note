"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Network, Search, Sparkles } from "lucide-react";
import { buttonStyles } from "@/components/ui/Button";
import { FeatureCard } from "@/components/home/FeatureCard";
import { Navbar } from "@/components/layout/Navbar";
import { getToken, clearToken } from "@/lib/auth";

// Illustrative sample data for the hero demo.
const demos = [
  {
    q: "Find my AI notes",
    hits: [
      ["Notes", "How embeddings work"],
      ["YouTube", "Intro to language models"],
    ],
  },
  {
    q: "That pasta video",
    hits: [
      ["YouTube", "Weeknight garlic pasta"],
      ["Instagram", "Fresh pasta at home"],
    ],
  },
  {
    q: "Design ideas",
    hits: [
      ["X", "Thread on spacing systems"],
      ["Notes", "Landing page sketch"],
    ],
  },
];

const sources = ["Notes", "YouTube", "X", "Instagram", "LinkedIn", "Threads", "Snapchat", "Music"];

export default function Home() {
  const [token, setTokenState] = useState("");
  const [demo, setDemo] = useState(demos[0]);
  const route = token ? "/userPage" : "/login";

  useEffect(() => {
    setTokenState(getToken() ?? "");
  }, []);

  function handleLogOut() {
    clearToken();
    setTokenState("");
    return <div>You have been logged out</div>;
  }

  return (
    <main className="min-h-screen bg-page text-ink">
      <Navbar render={handleLogOut} />

      {/* Hero */}
      <section className="mx-auto max-w-4xl px-6 pb-24 pt-32 text-center sm:pt-40">
        <h1 className="text-balance text-5xl font-semibold leading-[1.05] tracking-[-0.035em] sm:text-7xl">
          Your second brain, one search away
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-balance text-lg leading-relaxed text-ink-soft sm:text-xl">
          Collect links, notes and posts from everywhere. Pure Note finds the right one when you
          ask.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link href={route} className={buttonStyles("primary", "lg")}>
            Start using Pure Note
          </Link>
          <Link href="/public/vault" className={buttonStyles("secondary", "lg")}>
            Browse the Public Vault
          </Link>
        </div>

        {/* Interactive search preview */}
        <div className="mx-auto mt-14 max-w-2xl rounded-[2rem] bg-surface p-3 text-left shadow-g3">
          <Link href={route} className="flex h-14 items-center gap-3 rounded-full bg-tonal px-5">
            <Search className="size-5 shrink-0 text-ink-soft" />
            <span className="truncate text-lg">{demo.q}</span>
            <Sparkles className="ml-auto size-5 shrink-0 text-brand" />
          </Link>
          <ul className="divide-y divide-line/60 px-4" aria-live="polite">
            {demo.hits.map(([from, title]) => (
              <li key={title} className="flex items-center justify-between gap-4 py-4">
                <span className="truncate font-medium">{title}</span>
                <span className="text-sm text-ink-soft">{from}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2 px-2 pb-1">
            <span className="text-sm text-ink-soft">Try an example:</span>
            {demos.map((d) => (
              <button
                key={d.q}
                type="button"
                aria-pressed={demo.q === d.q}
                onClick={() => setDemo(d)}
                className="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-tonal aria-pressed:bg-brand-tonal aria-pressed:text-brand-on-tonal"
              >
                {d.q}
              </button>
            ))}
          </div>
        </div>

        {/* What you can save */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          {sources.map((s) => (
            <span key={s} className="rounded-full bg-surface px-4 py-1.5 text-sm text-ink-soft">
              {s}
            </span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-14 bg-surface px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 max-w-2xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">
              Everything you save, easy to find
            </h2>
            <p className="mt-3 text-lg text-ink-soft">
              Smart capture, AI search and automatic connections between the things you keep.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <FeatureCard
              icon={<Bookmark />}
              title="Quick Capture"
              text="Save web pages, notes and thoughts in a couple of clicks."
            />
            <FeatureCard
              icon={<Search />}
              title="Smart Search"
              className="md:order-first md:col-span-2"
              text="Find your content instantly with AI-powered semantic search."
            />
            <FeatureCard
              icon={<Network />}
              title="Connected"
              text="Discover connections between the things you have saved."
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-line px-6 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-ink-soft sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Pure Note. Open source and privacy focused.</p>
          <nav className="flex gap-6">
            <a href="#features" className="hover:text-ink">
              Features
            </a>
            <Link href="/public/vault" className="hover:text-ink">
              Public Vault
            </Link>
            <Link href={route} className="hover:text-ink">
              {token ? "My brain" : "Login"}
            </Link>
          </nav>
        </div>
      </footer>
    </main>
  );
}
