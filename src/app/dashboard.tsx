"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { PostDoc, PostsResponse, Sentiment, Status } from "@/lib/types";

const SENTIMENTS: { key: Sentiment | "all"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "negative", label: "Negative" },
  { key: "positive", label: "Positive" },
  { key: "neutral", label: "Neutral" },
  { key: "irrelevant", label: "Irrelevant" },
];

const BADGE: Record<Sentiment, string> = {
  negative: "bg-red-100 text-red-700 ring-red-200",
  positive: "bg-emerald-100 text-emerald-700 ring-emerald-200",
  neutral: "bg-slate-100 text-slate-700 ring-slate-200",
  irrelevant: "bg-zinc-100 text-zinc-500 ring-zinc-200",
};

const CARD: Record<Sentiment | "total", string> = {
  total: "border-sky-200 bg-white",
  negative: "border-red-200 bg-red-50",
  positive: "border-emerald-200 bg-emerald-50",
  neutral: "border-slate-200 bg-slate-50",
  irrelevant: "border-zinc-200 bg-zinc-50",
};

const NUM: Record<Sentiment | "total", string> = {
  total: "text-sky-700",
  negative: "text-red-600",
  positive: "text-emerald-600",
  neutral: "text-slate-600",
  irrelevant: "text-zinc-400",
};

function fmtPKT(iso: string | null | undefined) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return (
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(d) + " PKT"
  );
}

export default function Dashboard() {
  const [data, setData] = useState<PostsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sentiment, setSentiment] = useState<Sentiment | "all">("all");
  const [source, setSource] = useState("all");
  const [status, setStatus] = useState<"all" | Status>("all");
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = new URLSearchParams();
      if (sentiment !== "all") p.set("sentiment", sentiment);
      if (source !== "all") p.set("source", source);
      if (status !== "all") p.set("status", status);
      if (debouncedQ) p.set("q", debouncedQ);
      const res = await fetch("/api/posts?" + p.toString(), { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      setData((await res.json()) as PostsResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [sentiment, source, status, debouncedQ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function toggleStatus(post: PostDoc) {
    const next: Status = post.status === "addressed" ? "open" : "addressed";
    setBusy((b) => ({ ...b, [post._id]: true }));
    try {
      const res = await fetch("/api/posts/" + post._id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      await load();
    } catch {
      alert("Could not update the post status. Please try again.");
    } finally {
      setBusy((b) => ({ ...b, [post._id]: false }));
    }
  }

  async function sync() {
    setSyncing(true);
    setSyncMsg("Syncing latest posts from the 3 groups… this can take up to a minute.");
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "HTTP " + res.status);
      setSyncMsg("Sync complete: fetched " + j.fetched + " posts, " + j.newPosts + " new.");
      await load();
    } catch (e) {
      setSyncMsg("Sync failed: " + (e instanceof Error ? e.message : "unknown error"));
    } finally {
      setSyncing(false);
    }
  }

  const counts = data?.counts ?? { total: 0, negative: 0, positive: 0, neutral: 0, irrelevant: 0 };
  const posts = data?.posts ?? [];
  const filtersActive = sentiment !== "all" || source !== "all" || status !== "all" || debouncedQ !== "";

  const kpis = useMemo(
    () =>
      [
        { key: "total" as const, label: "Total Posts" },
        { key: "negative" as const, label: "Negative" },
        { key: "positive" as const, label: "Positive" },
        { key: "neutral" as const, label: "Neutral" },
        { key: "irrelevant" as const, label: "Irrelevant" },
      ],
    []
  );

  return (
    <div className="flex-1">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-600 to-indigo-700 text-lg font-bold text-white shadow">
              BP
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">BahriaPulse</h1>
              <p className="text-sm text-slate-500">Bahria Town Social Listening Dashboard</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{data?.totalAll ?? "—"}</span> posts stored
              <span className="mx-2 text-slate-300">|</span>
              Last synced: <span className="font-medium text-slate-800">{fmtPKT(data?.lastSyncedAt)}</span>
            </div>
            <button
              onClick={sync}
              disabled={syncing}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {syncing ? "Syncing…" : "↻ Sync Latest"}
            </button>
          </div>
        </div>
        {syncMsg && <div className="mx-auto max-w-7xl px-4 pb-3 text-sm text-slate-600 sm:px-6">{syncMsg}</div>}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {kpis.map((k) => {
            const active = (k.key === "total" && sentiment === "all") || sentiment === k.key;
            return (
              <button
                key={k.key}
                onClick={() => setSentiment(k.key === "total" ? "all" : k.key)}
                className={
                  "rounded-xl border p-4 text-left shadow-sm transition hover:shadow " +
                  CARD[k.key] +
                  (active ? " ring-2 ring-sky-500 ring-offset-1" : "")
                }
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k.label}</div>
                <div className={"mt-1 text-3xl font-bold " + NUM[k.key]}>{counts[k.key] ?? 0}</div>
              </button>
            );
          })}
        </section>

        <section className="mt-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
            {SENTIMENTS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSentiment(s.key)}
                className={
                  "rounded-md px-3 py-1.5 text-sm font-medium transition " +
                  (sentiment === s.key ? "bg-white text-slate-900 shadow" : "text-slate-600 hover:text-slate-900")
                }
              >
                {s.label}
              </button>
            ))}
          </div>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="all">All groups / sources</option>
            {(data?.sources ?? []).map((s) => (
              <option key={s.name} value={s.name}>
                {s.name} ({s.count})
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as "all" | Status)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
          >
            <option value="all">All statuses</option>
            <option value="open">Open ({data?.statusCounts.open ?? 0})</option>
            <option value="addressed">Addressed ({data?.statusCounts.addressed ?? 0})</option>
          </select>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search posts, authors, summaries…"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400"
          />
          {filtersActive && (
            <button
              onClick={() => {
                setSentiment("all");
                setSource("all");
                setStatus("all");
                setQ("");
              }}
              className="text-sm font-medium text-sky-700 hover:underline"
            >
              Clear
            </button>
          )}
        </section>

        <div className="mt-4 flex items-center justify-between text-sm text-slate-500">
          <span>
            {loading ? "Loading…" : "Showing " + posts.length + " post" + (posts.length === 1 ? "" : "s")}
            {filtersActive ? " (filtered)" : ""}
          </span>
          {error && <span className="text-red-600">Error: {error}</span>}
        </div>

        <section className="mt-3 grid gap-3">
          {!loading && posts.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
              No posts match these filters.
            </div>
          )}
          {posts.map((p) => {
            const long = (p.text || "").length > 280;
            const open = !!expanded[p._id];
            const text = long && !open ? p.text.slice(0, 280) + "…" : p.text;
            return (
              <article
                key={p._id}
                className={
                  "rounded-xl border bg-white p-4 shadow-sm " +
                  (p.status === "addressed" ? "border-emerald-200 opacity-80" : "border-slate-200")
                }
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className={"rounded-full px-2.5 py-0.5 font-semibold capitalize ring-1 " + BADGE[p.sentiment]}>{p.sentiment}</span>
                  {p.category && <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700 ring-1 ring-indigo-100">{p.category}</span>}
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
                    {p.sourceType === "search" ? "🔎 " : "👥 "}
                    {p.sourceName}
                  </span>
                  <span
                    className={
                      "rounded-full px-2.5 py-0.5 font-medium " +
                      (p.status === "addressed" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700")
                    }
                  >
                    {p.status === "addressed" ? "Addressed" : "Open"}
                  </span>
                  <span className="ml-auto text-slate-500">{fmtPKT(p.postedAt)}</span>
                </div>

                <p className="mt-3 text-[15px] font-semibold text-slate-900">{p.summary}</p>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                  {text}
                  {long && (
                    <button onClick={() => setExpanded((e) => ({ ...e, [p._id]: !open }))} className="ml-1 font-medium text-sky-700 hover:underline">
                      {open ? "Show less" : "Show more"}
                    </button>
                  )}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                  <span>
                    By <span className="font-medium text-slate-700">{p.authorName}</span>
                  </span>
                  <span>👍 {p.likesCount ?? 0}</span>
                  <span>💬 {p.commentsCount ?? 0}</span>
                  <span>↗ {p.sharesCount ?? 0} shares</span>
                  <div className="ml-auto flex items-center gap-2">
                    <a
                      href={p.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      View Post ↗
                    </a>
                    <button
                      onClick={() => toggleStatus(p)}
                      disabled={!!busy[p._id]}
                      className={
                        "rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 " +
                        (p.status === "addressed"
                          ? "border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                          : "bg-emerald-600 text-white hover:bg-emerald-700")
                      }
                    >
                      {p.status === "addressed" ? "Reopen" : "Mark Addressed"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 pt-2 text-center text-xs text-slate-400 sm:px-6">
        BahriaPulse · Facebook group &amp; public search posts · Sentiment classified with AI · Times shown in Pakistan time (PKT)
      </footer>
    </div>
  );
}
