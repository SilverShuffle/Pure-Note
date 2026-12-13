"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, Network, Search, Sparkles } from "lucide-react";
import { buttonStyles } from "@/components/ui/Button";
import { FeatureCard } from "@/components/home/FeatureCard";
import { Navbar } from "@/components/layout/Navbar";
import { getToken, clearToken } from "@/lib/auth";

const sources = ["Notes", "YouTube", "X", "Instagram", "LinkedIn", "Threads", "Snapchat", "Music"];

export default function Home() {
  const [token, setTokenState] = useState("");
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
      <section className="mx-auto max-w-4xl px-6 pb-20 pt-40 text-center sm:pt-48">
        <h1 className="text-5xl font-medium leading-[1.1] tracking-tight sm:text-6xl md:text-7xl">
          Your second brain,
          <br />
          one search away
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
          Collect links, notes and posts from everywhere. Pure Note organizes them and finds the
          right one when you ask.
        </p>

        {/* Search pill: a front door into the app */}
        <Link
          href={route}
          className="mx-auto mt-10 flex h-14 max-w-xl items-center gap-4 rounded-full border border-line bg-surface px-6 text-left text-ink-soft shadow-g1 transition-shadow hover:shadow-g2"
        >
          <Search className="size-5 shrink-0" />
          <span className="truncate">Ask something like &ldquo;Find my AI notes&rdquo;</span>
          <Sparkles className="ml-auto size-5 shrink-0 text-brand" />
        </Link>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href={route} className={buttonStyles("primary", "lg")}>
            Start using Pure Note
          </Link>
          <Link href="/public/vault" className={buttonStyles("secondary", "lg")}>
            Browse the Public Vault
          </Link>
        </div>

        {/* What you can save */}
        <div className="mt-12 flex flex-wrap items-center justify-center gap-2">
          {sources.map((s) => (
            <span
              key={s}
              className="rounded-full border border-line px-4 py-1.5 text-sm text-ink-soft"
            >
              {s}
            </span>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-20 border-t border-line bg-surface px-6 py-24">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 max-w-2xl">
            <h2 className="text-3xl font-medium tracking-tight sm:text-4xl">
              Everything you save, easy to find
            </h2>
            <p className="mt-3 text-lg text-ink-soft">
              Smart capture, AI search and automatic connections between the things you keep.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            <FeatureCard
              icon={<Bookmark />}
              title="Quick Capture"
              text="Save web pages, notes and thoughts in a couple of clicks."
            />
            <FeatureCard
              icon={<Search />}
              title="Smart Search"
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
