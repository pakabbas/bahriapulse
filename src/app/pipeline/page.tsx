"use client";

import { useCallback, useEffect, useState } from "react";
import Nav from "../nav";

interface Source {
  index: number;
  type: "group" | "search";
  name: string;
  url: string;
}

interface StatusResp {
  total: number;
  pending: number;
  processed: number;
  negativeUnsent: number;
  negativeSent: number;
  sources: Source[];
  smtpConfigured: boolean;
  smtpUserMasked: string | null;
  smtpUser: string | null;
}

type RowState = "idle" | "running" | "done" | "error";

interface SourceRow {
  state: RowState;
  detail: string;
}

const LIMITS = [5, 10, 20];

export default function PipelinePage() {
  const [status, setStatus] = useState<StatusResp | null>(null);
  const [statusErr, setStatusErr] = useState<string | null>(null);
  const [limit, setLimit] = useState(10);

  const [fetching, setFetching] = useState(false);
  const [fetchDone, setFetchDone] = useState(0);
  const [rows, setRows] = useState<SourceRow[]>([]);
  const [fetchMsg, setFetchMsg] = useState<string | null>(null);

  const [classifying, setClassifying] = useState(false);
  const [classifyTotal, setClassifyTotal] = useState(0);
  const [classifyDone, setClassifyDone] = useState(0);
  const [tally, setTally] = useState({ positive: 0, negative: 0, neutral: 0, irrelevant: 0 });
  const [classifyLog, setClassifyLog] = useState<string[]>([]);
  const [classifyMsg, setClassifyMsg] = useState<string | null>(null);

  const [to, setTo] = useState("");
  const [includeAlreadySent, setIncludeAlreadySent] = useState(false);
  const [emailing, setEmailing] = useState(false);
  const [emailMsg, setEmailMsg] = useState<string | null>(null);
  const [emailErr, setEmailErr] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/pipeline/status", { cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "HTTP " + res.status);
      setStatus(j as StatusResp);
      setStatusErr(null);
      setTo((prev) => prev || j.smtpUser || "");
      setRows((prev) => (prev.length ? prev : (j.sources as Source[]).map(() => ({ state: "idle" as RowState, detail: "Waiting" }))));
    } catch (e) {
      setStatusErr(e instanceof Error ? e.message : "Failed to load status");
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const sources = status?.sources ?? [];

  async function runFetch() {
    if (!sources.length) return;
    setFetching(true);
    setFetchDone(0);
    setFetchMsg(null);
    setRows(sources.map(() => ({ state: "idle", detail: "Waiting" })));
    let newTotal = 0;
    let fetchedTotal = 0;
    let dupTotal = 0;
    let failed = 0;
    for (let i = 0; i < sources.length; i++) {
      setRows((prev) => prev.map((r, idx) => (idx === i ? { state: "running", detail: "Fetching from Facebook…" } : r)));
      try {
        const res = await fetch("/api/pipeline/fetch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sourceIndex: i, limit }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "HTTP " + res.status);
        newTotal += j.newPending ?? 0;
        fetchedTotal += j.fetched ?? 0;
        dupTotal += j.duplicatesSkipped ?? 0;
        setRows((prev) =>
          prev.map((r, idx) =>
            idx === i
              ? { state: "done", detail: `${j.fetched} fetched, ${j.newPending} new pending, ${j.duplicatesSkipped} duplicates skipped` }
              : r
          )
        );
      } catch (e) {
        failed++;
        setRows((prev) => prev.map((r, idx) => (idx === i ? { state: "error", detail: e instanceof Error ? e.message : "Failed" } : r)));
      }
      setFetchDone(i + 1);
      await loadStatus();
    }
    setFetchMsg(
      `Step 1 finished: ${fetchedTotal} fetched, ${newTotal} new pending, ${dupTotal} duplicates skipped` +
        (failed ? `, ${failed} source${failed === 1 ? "" : "s"} failed` : "") +
        "."
    );
    setFetching(false);
  }

  async function runClassify() {
    setClassifying(true);
    setClassifyMsg(null);
    setClassifyLog([]);
    setTally({ positive: 0, negative: 0, neutral: 0, irrelevant: 0 });
    const startPending = status?.pending ?? 0;
    setClassifyTotal(startPending);
    setClassifyDone(0);
    if (startPending === 0) {
      setClassifyMsg("Nothing pending. Run Step 1 first if you want new posts.");
      setClassifying(false);
      return;
    }
    let done = 0;
    const sums = { positive: 0, negative: 0, neutral: 0, irrelevant: 0 };
    try {
      for (let guard = 0; guard < 200; guard++) {
        const res = await fetch("/api/pipeline/classify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ batchSize: 15 }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || "HTTP " + res.status);
        const n = Number(j.processedCount) || 0;
        done += n;
        for (const k of ["positive", "negative", "neutral", "irrelevant"] as const) sums[k] += Number(j.breakdown?.[k]) || 0;
        setClassifyDone(done);
        setTally({ ...sums });
        setClassifyLog((log) => [
          ...log,
          `Batch: ${n} classified (${j.breakdown?.negative ?? 0} negative, ${j.breakdown?.positive ?? 0} positive, ${j.breakdown?.neutral ?? 0} neutral, ${j.breakdown?.irrelevant ?? 0} irrelevant). ${j.remainingPending} still pending.`,
        ]);
        await loadStatus();
        if ((j.remainingPending ?? 0) === 0 || n === 0) break;
      }
      setClassifyMsg(`Step 2 finished: ${done} post${done === 1 ? "" : "s"} classified and marked Processed.`);
    } catch (e) {
      setClassifyMsg("Step 2 stopped: " + (e instanceof Error ? e.message : "unknown error"));
    } finally {
      setClassifying(false);
      await loadStatus();
    }
  }

  async function runEmail() {
    setEmailing(true);
    setEmailMsg(null);
    setEmailErr(false);
    try {
      const res = await fetch("/api/pipeline/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ to, includeAlreadySent }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "HTTP " + res.status);
      if (!j.sentCount) setEmailMsg(j.message || "No negative posts ready to email.");
      else setEmailMsg(`Sent ${j.sentCount} negative post${j.sentCount === 1 ? "" : "s"} to ${(j.to || []).join(", ")}.`);
      await loadStatus();
    } catch (e) {
      setEmailErr(true);
      setEmailMsg(e instanceof Error ? e.message : "Email failed");
    } finally {
      setEmailing(false);
    }
  }

  const fetchPct = sources.length ? Math.round((fetchDone / sources.length) * 100) : 0;
  const classifyPct = classifyTotal ? Math.min(100, Math.round((classifyDone / classifyTotal) * 100)) : 0;

  const cards = [
    { label: "Pending", value: status?.pending, cls: "border-amber-200 bg-amber-50 text-amber-700" },
    { label: "Processed", value: status?.processed, cls: "border-sky-200 bg-sky-50 text-sky-700" },
    { label: "Negative Ready to Email", value: status?.negativeUnsent, cls: "border-red-200 bg-red-50 text-red-700" },
    { label: "Already Emailed", value: status?.negativeSent, cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  ];

  return (
    <div className="flex-1">
      <Nav />
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pipeline</h1>
          <p className="text-sm text-slate-500">Fetch Facebook posts, classify them with AI, then email the negative ones.</p>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {statusErr && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{statusErr}</div>}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className={"rounded-xl border p-4 shadow-sm " + c.cls}>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{c.label}</div>
              <div className="mt-1 text-3xl font-bold">{c.value ?? "—"}</div>
            </div>
          ))}
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-sky-700">Step 1</div>
              <h2 className="text-lg font-bold text-slate-900">Fetch from Facebook</h2>
              <p className="text-sm text-slate-500">Pulls the 3 groups and 3 searches and saves new posts as Pending. Existing posts are left unchanged.</p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm text-slate-600">
                Posts per source
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  disabled={fetching}
                  className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                >
                  {LIMITS.map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button
                onClick={runFetch}
                disabled={fetching || classifying || !sources.length}
                className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {fetching ? "Fetching…" : "Run Step 1: Fetch from Facebook"}
              </button>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>Progress</span>
              <span>{fetchDone}/{sources.length || 6}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-sky-600 transition-all" style={{ width: fetchPct + "%" }} />
            </div>
          </div>

          <ul className="mt-4 divide-y divide-slate-100 rounded-lg border border-slate-100">
            {sources.map((s, i) => {
              const row = rows[i] ?? { state: "idle" as RowState, detail: "Waiting" };
              return (
                <li key={s.index} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                  <span className="mt-0.5 w-5 text-center">
                    {row.state === "running" ? <span className="inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-sky-600 border-t-transparent" /> : null}
                    {row.state === "done" ? <span className="font-bold text-emerald-600">✓</span> : null}
                    {row.state === "error" ? <span className="font-bold text-red-600">✕</span> : null}
                    {row.state === "idle" ? <span className="text-slate-300">○</span> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-800">
                      {s.type === "search" ? "🔎 " : "👥 "}
                      {s.name}
                    </div>
                    <div className={"text-xs " + (row.state === "error" ? "text-red-600" : "text-slate-500")}>{row.detail}</div>
                  </div>
                </li>
              );
            })}
          </ul>
          {fetchMsg && <p className="mt-3 text-sm text-slate-700">{fetchMsg}</p>}
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Step 2</div>
              <h2 className="text-lg font-bold text-slate-900">Enrich / Classify using AI</h2>
              <p className="text-sm text-slate-500">Classifies pending posts with Gemini and marks them Processed.</p>
            </div>
            <button
              onClick={runClassify}
              disabled={classifying || fetching}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {classifying ? "Classifying…" : "Run Step 2: Classify Pending Posts"}
            </button>
          </div>
          <div className="mt-4">
            <div className="mb-1 flex justify-between text-xs text-slate-500">
              <span>Classified</span>
              <span>{classifyDone} / {classifyTotal || status?.pending || 0}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: classifyPct + "%" }} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-red-100 px-2.5 py-0.5 font-semibold text-red-700">Negative {tally.negative}</span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-700">Positive {tally.positive}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-semibold text-slate-700">Neutral {tally.neutral}</span>
            <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-semibold text-zinc-500">Irrelevant {tally.irrelevant}</span>
          </div>
          {classifyLog.length > 0 && (
            <ul className="mt-3 max-h-40 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              {classifyLog.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          )}
          {classifyMsg && <p className="mt-3 text-sm text-slate-700">{classifyMsg}</p>}
        </section>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-red-700">Step 3</div>
            <h2 className="text-lg font-bold text-slate-900">Send negative posts to email</h2>
            <p className="text-sm text-slate-500">
              Sends processed negative posts that have not been emailed yet, via {status?.smtpUserMasked ?? "the configured Gmail"} SMTP.
              {status && !status.smtpConfigured ? " SMTP is not configured." : ""}
            </p>
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="flex-1 text-sm text-slate-600">
              Recipient email(s)
              <input
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="name@example.com, team@example.com"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
              />
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm text-slate-600">
              <input type="checkbox" checked={includeAlreadySent} onChange={(e) => setIncludeAlreadySent(e.target.checked)} />
              Include already emailed
            </label>
            <button
              onClick={runEmail}
              disabled={emailing || !status?.smtpConfigured}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {emailing ? "Sending…" : "Run Step 3: Email Negative Posts"}
            </button>
          </div>
          {emailMsg && <p className={"mt-3 text-sm " + (emailErr ? "text-red-600" : "text-slate-700")}>{emailMsg}</p>}
        </section>
      </main>
    </div>
  );
}
