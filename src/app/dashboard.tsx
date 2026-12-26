"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { AuthorType, PostDoc, PostsResponse, PostType, Sentiment, Status } from "@/lib/types";
import { buildDemoPostsResponse } from "@/lib/demo-crm";
import { DATE_PRESETS, pktYmd, rangeForPreset, type DatePreset } from "@/lib/date-range";
import { POST_TYPE_LABEL, POST_TYPES } from "@/lib/post-type";
import { DemoBanner, FigureSkeleton } from "./ui";

const SENTIMENTS: { key: Sentiment | "all" | "pending"; label: string }[] = [
  { key: "all", label: "All" },
  { key: "negative", label: "Negative" },
  { key: "positive", label: "Positive" },
  { key: "neutral", label: "Neutral" },
  { key: "irrelevant", label: "Irrelevant" },
  { key: "pending", label: "Pending" },
];

const BADGE: Record<Sentiment, string> = {
  negative: "bg-rose-50 text-rose-700 ring-rose-200",
  positive: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  neutral: "bg-slate-50 text-slate-700 ring-slate-200",
  irrelevant: "bg-zinc-50 text-zinc-500 ring-zinc-200",
};

const STRIPE: Record<Sentiment | "pending", string> = {
  negative: "bg-rose-500",
  positive: "bg-emerald-500",
  neutral: "bg-slate-400",
  irrelevant: "bg-zinc-300",
  pending: "bg-amber-400",
};

const KPI_TONE: Record<Sentiment | "total", { wrap: string; num: string; bar: string }> = {
  total: { wrap: "from-[#0f5c56] to-[#0c1614] text-white", num: "text-white", bar: "bg-white/70" },
  negative: { wrap: "from-rose-50 to-white text-ink", num: "text-rose-700", bar: "bg-rose-500" },
  positive: { wrap: "from-emerald-50 to-white text-ink", num: "text-emerald-700", bar: "bg-emerald-500" },
  neutral: { wrap: "from-slate-50 to-white text-ink", num: "text-slate-700", bar: "bg-slate-400" },
  irrelevant: { wrap: "from-zinc-50 to-white text-ink", num: "text-zinc-500", bar: "bg-zinc-300" },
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

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

export default function Dashboard() {
  const [data, setData] = useState<PostsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sentiment, setSentiment] = useState<Sentiment | "all" | "pending">("negative");
  const [source, setSource] = useState("all");
  const [status, setStatus] = useState<"all" | Status>("all");
  const [authorType, setAuthorType] = useState<"all" | AuthorType>("all");
  const [postType, setPostType] = useState<"all" | PostType>("personal_issue");
  const [datePreset, setDatePreset] = useState<DatePreset>("month");
  const [customStart, setCustomStart] = useState(pktYmd());
  const [customEnd, setCustomEnd] = useState(pktYmd());
  const [customOpen, setCustomOpen] = useState(false);
  const [draftStart, setDraftStart] = useState(pktYmd());
  const [draftEnd, setDraftEnd] = useState(pktYmd());
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(t);
  }, [q]);

  const dateRange = useMemo(
    () => rangeForPreset(datePreset, { start: customStart, end: customEnd }),
    [datePreset, customStart, customEnd]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const from = dateRange.from.toISOString();
    const to = dateRange.to.toISOString();
    try {
      const p = new URLSearchParams();
      if (sentiment !== "all") p.set("sentiment", sentiment);
      if (source !== "all") p.set("source", source);
      if (status !== "all") p.set("status", status);
      if (authorType !== "all") p.set("authorType", authorType);
      if (postType !== "all") p.set("postType", postType);
      p.set("from", from);
      p.set("to", to);
      if (debouncedQ) p.set("q", debouncedQ);
      const res = await fetch("/api/posts?" + p.toString(), { cache: "no-store" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      setData((await res.json()) as PostsResponse);
      setDemoMode(false);
    } catch {
      setData(buildDemoPostsResponse({ sentiment, source, status, authorType, postType, from, to, q: debouncedQ }));
      setDemoMode(true);
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [sentiment, source, status, authorType, postType, dateRange, debouncedQ]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function toggleStatus(post: PostDoc) {
    const next: Status = post.status === "addressed" ? "open" : "addressed";
    setBusy((b) => ({ ...b, [post._id]: true }));
    setActionError(null);
    try {
      if (demoMode) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                posts: prev.posts.map((p) => (p._id === post._id ? { ...p, status: next } : p)),
                statusCounts: {
                  open: prev.posts.filter((p) => (p._id === post._id ? next : p.status) === "open").length,
                  addressed: prev.posts.filter((p) => (p._id === post._id ? next : p.status) === "addressed").length,
                },
              }
            : prev
        );
        return;
      }
      const res = await fetch("/api/posts/" + post._id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      await load();
    } catch {
      setActionError("Could not update the post status. Please try again.");
    } finally {
      setBusy((b) => ({ ...b, [post._id]: false }));
    }
  }

  const ready = !!data;
  const counts = data?.counts ?? { total: 0, negative: 0, positive: 0, neutral: 0, irrelevant: 0, pending: 0 };
  const posts = data?.posts ?? [];
  const filtersActive =
    sentiment !== "all" ||
    source !== "all" ||
    status !== "all" ||
    authorType !== "all" ||
    postType !== "all" ||
    datePreset !== "month" ||
    debouncedQ !== "";
  const authorCounts = data?.authorTypeCounts ?? { person: 0, page: 0, unknown: 0 };
  const postTypeCounts = data?.postTypeCounts ?? { personal_issue: 0, news: 0, listing: 0, community: 0 };
  const classified = counts.negative + counts.positive + counts.neutral + counts.irrelevant;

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
      <section className="border-b border-[var(--bp-line)] bg-white/55 backdrop-blur-sm">
        <div className="flex flex-col gap-5 px-4 py-6 sm:px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal">Live listening</p>
            <h1 className="font-display mt-1 text-3xl tracking-tight text-ink sm:text-4xl">Mentions</h1>
            <p className="mt-2 text-sm leading-6 text-muted sm:text-[15px]">
              Track resident chatter, surface complaints, and close the loop on posts that need a response.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:flex-wrap">
            <div className="min-w-0 rounded-2xl border border-[var(--bp-line)] bg-white/80 px-4 py-3 text-sm text-muted shadow-sm">
              {ready ? (
                <>
                  <div>
                    <span className="font-semibold text-ink">{data.totalAll}</span> posts stored
                  </div>
                  <div className="mt-0.5 text-xs">Last synced {fmtPKT(data.lastSyncedAt)}</div>
                </>
              ) : (
                <div aria-busy="true" aria-label="Loading mention totals">
                  <FigureSkeleton className="h-4 w-28" />
                  <div className="mt-2">
                    <FigureSkeleton className="h-3 w-36" />
                  </div>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => load()}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--bp-line)] bg-white px-4 text-sm font-semibold text-ink transition hover:bg-[#f7faf8]"
              >
                Refresh
              </button>
              <Link
                href="/pipeline"
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,92,86,0.28)] transition hover:bg-[#0c4b46]"
              >
                Open Pipeline
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="px-4 py-6 sm:px-6">
        {demoMode ? (
          <div className="mb-5">
            <DemoBanner>Preview mentions for this workspace. The live feed is currently unavailable.</DemoBanner>
          </div>
        ) : null}
        {ready && counts.pending > 0 && (
          <Link
            href="/pipeline"
            className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 shadow-sm"
          >
            <span>
              <span className="font-semibold">{counts.pending}</span> post{counts.pending === 1 ? "" : "s"} waiting for review.
            </span>
            <span className="font-semibold">Review now →</span>
          </Link>
        )}

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {kpis.map((k) => {
            const active = (k.key === "total" && sentiment === "all") || sentiment === k.key;
            const value = counts[k.key] ?? 0;
            const share = k.key === "total" ? 100 : classified ? Math.round((value / classified) * 100) : 0;
            const tone = KPI_TONE[k.key];
            return (
              <button
                key={k.key}
                onClick={() => setSentiment(k.key === "total" ? "all" : k.key)}
                className={
                  "overflow-hidden rounded-2xl border border-[var(--bp-line)] bg-gradient-to-br p-4 text-left shadow-[0_10px_30px_rgba(16,33,28,0.05)] transition hover:-translate-y-0.5 " +
                  tone.wrap +
                  (active ? " ring-2 ring-[#1a8a7e] ring-offset-2 ring-offset-[#f3f6f4]" : "")
                }
              >
                <div className={"text-[11px] font-semibold uppercase tracking-[0.16em] " + (k.key === "total" ? "text-white/70" : "text-muted")}>
                  {k.label}
                </div>
                <div className={"mt-2 font-display text-3xl leading-none " + tone.num}>
                  {ready ? value : <FigureSkeleton className={"h-8 w-14 " + (k.key === "total" ? "bg-white/25" : "")} />}
                </div>
                <div className={"mt-3 h-1.5 overflow-hidden rounded-full " + (k.key === "total" ? "bg-white/15" : "bg-black/5")}>
                  {ready ? <div className={"h-full rounded-full " + tone.bar} style={{ width: share + "%" }} /> : <div className="bp-skeleton h-full w-2/3 rounded-full" />}
                </div>
                <div className={"mt-2 text-[11px] " + (k.key === "total" ? "text-white/60" : "text-muted")}>
                  {ready ? (k.key === "total" ? "Across all sources" : share + "% of reviewed") : <FigureSkeleton className="h-3 w-20" />}
                </div>
              </button>
            );
          })}
        </section>

        <section className="bp-card sticky top-[4.6rem] z-20 mt-6 overflow-hidden rounded-2xl p-3 sm:p-4">
          <div className="flex flex-col gap-3">
            <div className="-mx-1 flex flex-wrap gap-1 px-1 pb-1">
              {DATE_PRESETS.map((d) => (
                <button
                  key={d.key}
                  onClick={() => {
                    if (d.key === "custom") {
                      setDraftStart(customStart);
                      setDraftEnd(customEnd);
                      setCustomOpen(true);
                      return;
                    }
                    setDatePreset(d.key);
                  }}
                  className={
                    "shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition " +
                    (datePreset === d.key ? "bg-[#0f5c56] text-white" : "bg-[#eef3f0] text-muted hover:text-ink")
                  }
                >
                  {d.label}
                </button>
              ))}
            </div>
            {datePreset === "custom" ? (
              <p className="text-xs text-muted">
                Custom range {dateRange.startYmd} to {dateRange.endYmd}
              </p>
            ) : null}
            <div className="-mx-1 flex flex-wrap gap-1 px-1 pb-1">
              {SENTIMENTS.map((s) => (
                <button
                  key={s.key}
                  onClick={() => setSentiment(s.key)}
                  className={
                    "shrink-0 rounded-full px-3.5 py-2 text-sm font-semibold transition " +
                    (sentiment === s.key ? "bg-[#0c1614] text-white" : "bg-[#eef3f0] text-muted hover:text-ink")
                  }
                >
                  {s.label}
                  {s.key !== "all" && ready ? (
                    <span className="ml-1.5 text-[11px] opacity-70">{counts[s.key]}</span>
                  ) : s.key !== "all" ? (
                    <span className="ml-1.5 inline-block">
                      <FigureSkeleton className="h-3 w-5 align-middle" />
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="min-h-11 min-w-0 max-w-full flex-1 basis-[calc(50%-0.25rem)] rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink sm:basis-[calc(33.3%-0.35rem)] xl:basis-0 xl:max-w-[13rem]"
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
                className="min-h-11 min-w-0 flex-1 basis-[calc(50%-0.25rem)] rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink sm:basis-[calc(33.3%-0.35rem)] xl:basis-0"
              >
                <option value="all">All statuses</option>
                <option value="open">{ready ? `Open (${data.statusCounts.open})` : "Open"}</option>
                <option value="addressed">{ready ? `Addressed (${data.statusCounts.addressed})` : "Addressed"}</option>
              </select>
              <select
                value={authorType}
                onChange={(e) => setAuthorType(e.target.value as "all" | AuthorType)}
                className="min-h-11 min-w-0 flex-1 basis-[calc(50%-0.25rem)] rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink sm:basis-[calc(33.3%-0.35rem)] xl:basis-0"
              >
                <option value="all">All authors</option>
                <option value="person">{ready ? `People (${authorCounts.person})` : "People"}</option>
                <option value="page">{ready ? `Pages (${authorCounts.page})` : "Pages"}</option>
                <option value="unknown">{ready ? `Unknown (${authorCounts.unknown})` : "Unknown"}</option>
              </select>
              <select
                value={postType}
                onChange={(e) => setPostType(e.target.value as "all" | PostType)}
                className="min-h-11 min-w-0 flex-1 basis-[calc(50%-0.25rem)] rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink sm:basis-[calc(33.3%-0.35rem)] xl:basis-0"
              >
                <option value="all">All post types</option>
                {POST_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ready ? `${t === "personal_issue" ? "Personal issues" : POST_TYPE_LABEL[t]} (${postTypeCounts[t]})` : t === "personal_issue" ? "Personal issues" : POST_TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
              <label className="relative block min-w-0 flex-1 basis-full sm:basis-[calc(66.6%-0.25rem)] xl:basis-0 xl:min-w-[12rem]">
                <span className="sr-only">Search posts</span>
                <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" aria-hidden>
                  <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M16 16.5 20 20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search posts, authors…"
                  className="min-h-11 w-full rounded-xl border border-[var(--bp-line)] bg-white py-2 pl-9 pr-3 text-sm text-ink placeholder:text-muted"
                />
              </label>
              {filtersActive && (
                <button
                  onClick={() => {
                    setSentiment("all");
                    setSource("all");
                    setStatus("all");
                    setAuthorType("all");
                    setPostType("all");
                    setDatePreset("month");
                    setCustomOpen(false);
                    setQ("");
                  }}
                  className="min-h-11 shrink-0 rounded-xl px-3 text-sm font-semibold text-teal hover:bg-[#eef3f0]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </section>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
          <span>
            {!ready ? (
              <span className="inline-flex items-center gap-2" aria-busy="true">
                <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#0f5c56] border-t-transparent" />
                Loading mentions…
              </span>
            ) : (
              <>
                {"Showing " + posts.length + " post" + (posts.length === 1 ? "" : "s")}
                {filtersActive ? " (filtered)" : ""}
              </>
            )}
          </span>
          {(error || actionError) && <span className="font-medium text-rose-700">{error ? "Error: " + error : actionError}</span>}
        </div>

        <section className="mt-3 grid gap-3">
          {loading && !data &&
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bp-card rounded-2xl p-5">
                <div className="bp-skeleton h-4 w-40 rounded-full" />
                <div className="bp-skeleton mt-4 h-5 w-3/4 rounded-full" />
                <div className="bp-skeleton mt-3 h-4 w-full rounded-full" />
                <div className="bp-skeleton mt-2 h-4 w-5/6 rounded-full" />
              </div>
            ))}

          {error && !data && (
            <div className="bp-card rounded-2xl px-6 py-14 text-center">
              <div className="font-display text-2xl text-ink">Could not load posts</div>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">The listening feed is unavailable right now. Check the connection and try again.</p>
              <button onClick={() => load()} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white">
                Try again
              </button>
            </div>
          )}

          {!loading && data && posts.length === 0 && (
            <div className="bp-card rounded-2xl border-dashed px-6 py-14 text-center">
              <div className="font-display text-2xl text-ink">No posts in this view</div>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                Try another sentiment, source, or search. New mentions arrive from Pipeline.
              </p>
              <Link href="/pipeline" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white">
                Go to Pipeline
              </Link>
            </div>
          )}

          {posts.map((p) => {
            const pending = p.pipelineStatus === "pending" || !p.sentiment;
            const tone: Sentiment | "pending" = pending || !p.sentiment ? "pending" : p.sentiment;
            const long = (p.text || "").length > 280;
            const open = !!expanded[p._id];
            const text = long && !open ? p.text.slice(0, 280) + "…" : p.text;
            return (
              <article
                key={p._id}
                className={
                  "bp-card relative overflow-hidden rounded-2xl p-4 sm:p-5 " +
                  (p.status === "addressed" ? "opacity-85" : "")
                }
              >
                <span className={"absolute inset-y-0 left-0 w-1.5 " + STRIPE[tone]} />
                <div className="flex flex-wrap items-center gap-1.5 pl-2 text-xs sm:gap-2">
                  {pending || !p.sentiment ? (
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-800 ring-1 ring-amber-200">Pending</span>
                  ) : (
                    <span className={"rounded-full px-2.5 py-1 font-semibold capitalize ring-1 " + BADGE[p.sentiment]}>{p.sentiment}</span>
                  )}
                  {p.sentiment === "negative" && p.emailedAt ? (
                    <span className="rounded-full bg-sky-50 px-2.5 py-1 font-medium text-sky-700 ring-1 ring-sky-100">Emailed</span>
                  ) : null}
                  {p.category && <span className="truncate rounded-full bg-[#eef6f4] px-2.5 py-1 font-medium text-teal ring-1 ring-[#d5e8e4]">{p.category}</span>}
                  {p.postType ? (
                    <span className="rounded-full bg-violet-50 px-2.5 py-1 font-medium text-violet-800 ring-1 ring-violet-100">
                      {POST_TYPE_LABEL[p.postType]}
                    </span>
                  ) : null}
                  <span className="max-w-full truncate rounded-full bg-[#eef3f0] px-2.5 py-1 font-medium text-muted">
                    {p.sourceType === "search" ? "Search" : "Group"} · {p.sourceName}
                  </span>
                  <span
                    className={
                      "rounded-full px-2.5 py-1 font-medium " +
                      (p.authorType === "page"
                        ? "bg-indigo-50 text-indigo-700"
                        : p.authorType === "person"
                          ? "bg-slate-100 text-slate-700"
                          : "bg-zinc-100 text-zinc-500")
                    }
                  >
                    {p.authorType === "page" ? "Facebook Page" : p.authorType === "person" ? "Person" : "Author unknown"}
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 font-medium text-ink ring-1 ring-[var(--bp-line)]">
                    {p.authorName?.trim() || "Unknown author"}
                  </span>
                  <span
                    className={
                      "rounded-full px-2.5 py-1 font-medium " +
                      (p.status === "addressed" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800")
                    }
                  >
                    {p.status === "addressed" ? "Addressed" : "Open"}
                  </span>
                  <span className="ml-auto text-muted">{fmtPKT(p.postedAt)}</span>
                </div>

                <p className="mt-3 pl-2 text-[15px] font-semibold leading-6 text-ink">
                  {pending ? "Awaiting review" : p.summary}
                </p>
                <p className="mt-1.5 whitespace-pre-line pl-2 text-sm leading-6 text-muted">
                  {text}
                  {long && (
                    <button onClick={() => setExpanded((e) => ({ ...e, [p._id]: !open }))} className="ml-1 font-semibold text-teal hover:underline">
                      {open ? "Show less" : "Show more"}
                    </button>
                  )}
                </p>

                <div className="mt-4 flex flex-col gap-3 pl-2 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0c1614] text-[11px] font-bold text-white">
                      {initials(p.authorName || "U")}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink">{p.authorName}</div>
                      <div className="text-xs text-muted">
                        {p.likesCount ?? 0} likes · {p.commentsCount ?? 0} comments · {p.sharesCount ?? 0} shares
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                    <a
                      href={p.postUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-10 items-center rounded-xl border border-[var(--bp-line)] px-3 text-xs font-semibold text-ink transition hover:bg-[#f7faf8]"
                    >
                      View post
                    </a>
                    <button
                      onClick={() => toggleStatus(p)}
                      disabled={!!busy[p._id]}
                      className={
                        "inline-flex min-h-10 items-center rounded-xl px-3 text-xs font-semibold transition disabled:opacity-60 " +
                        (p.status === "addressed"
                          ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                          : "bg-emerald-700 text-white hover:bg-emerald-800")
                      }
                    >
                      {busy[p._id] ? "Saving…" : p.status === "addressed" ? "Reopen" : "Mark addressed"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      {customOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1614]/45 px-4" role="dialog" aria-modal="true" aria-labelledby="custom-range-title">
          <div className="w-full max-w-md rounded-2xl border border-[var(--bp-line)] bg-white p-5 shadow-[0_24px_60px_rgba(12,22,20,0.22)]">
            <h2 id="custom-range-title" className="font-display text-2xl text-ink">
              Custom date range
            </h2>
            <p className="mt-1 text-sm text-muted">Choose a start date and an end date for the mentions feed.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-ink">
                Start date
                <input
                  type="date"
                  value={draftStart}
                  onChange={(e) => setDraftStart(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink"
                />
              </label>
              <label className="block text-sm font-medium text-ink">
                End date
                <input
                  type="date"
                  value={draftEnd}
                  onChange={(e) => setDraftEnd(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink"
                />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setCustomOpen(false)}
                className="inline-flex min-h-11 items-center rounded-xl border border-[var(--bp-line)] px-4 text-sm font-semibold text-ink"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  if (!draftStart || !draftEnd) return;
                  setCustomStart(draftStart);
                  setCustomEnd(draftEnd);
                  setDatePreset("custom");
                  setCustomOpen(false);
                }}
                className="inline-flex min-h-11 items-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white"
              >
                Apply range
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
