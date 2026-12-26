"use client";

import { useCallback, useEffect, useState } from "react";
import { DEMO_PIPELINE_STATUS } from "@/lib/demo-crm";
import { DemoBanner } from "../ui";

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
  const [demoMode, setDemoMode] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/pipeline/status", { cache: "no-store" });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || "HTTP " + res.status);
      setStatus(j as StatusResp);
      setStatusErr(null);
      setDemoMode(false);
      setTo((prev) => prev || j.smtpUser || "");
      setRows((prev) => (prev.length ? prev : (j.sources as Source[]).map(() => ({ state: "idle" as RowState, detail: "Waiting" }))));
    } catch {
      setStatus(DEMO_PIPELINE_STATUS);
      setStatusErr(null);
      setDemoMode(true);
      setRows(DEMO_PIPELINE_STATUS.sources.map(() => ({ state: "idle" as RowState, detail: "Demo source · waiting" })));
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const sources = status?.sources ?? [];

  async function runFetch() {
    if (!sources.length) return;
    if (demoMode) {
      setFetchMsg("Demo mode: live Facebook fetch needs MongoDB and Apify credentials.");
      return;
    }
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
    if (demoMode) {
      setClassifyMsg("Demo mode: live Gemini classification needs MongoDB and a Gemini API key.");
      return;
    }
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
    if (demoMode) {
      setEmailErr(true);
      setEmailMsg("Demo mode: live email needs SMTP credentials.");
      return;
    }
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
    { label: "Pending", value: status?.pending, hint: "Need classification", tone: "text-amber-800" },
    { label: "Processed", value: status?.processed, hint: "Ready on dashboard", tone: "text-teal" },
    { label: "Ready to email", value: status?.negativeUnsent, hint: "Negative and unsent", tone: "text-rose-700" },
    { label: "Already emailed", value: status?.negativeSent, hint: "Alerts delivered", tone: "text-emerald-700" },
  ];

  const stepState = [
    fetching ? "running" : fetchDone > 0 ? "done" : "idle",
    classifying ? "running" : classifyDone > 0 ? "done" : "idle",
    emailing ? "running" : emailMsg && !emailErr ? "done" : "idle",
  ];

  return (
    <div className="flex-1">
      <section className="border-b border-[var(--bp-line)] bg-white/55 backdrop-blur-sm">
        <div className="px-4 py-6 sm:px-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal">Operations</p>
          <h1 className="font-display mt-1 text-3xl tracking-tight text-ink sm:text-4xl">Pipeline</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted sm:text-[15px]">
            Fetch Facebook posts, classify them with AI, then email the negative ones to the team.
          </p>
          <ol className="mt-5 grid gap-2 sm:grid-cols-3">
            {["Fetch", "Classify", "Email"].map((label, i) => (
              <li key={label} className="bp-card flex items-center gap-3 rounded-2xl px-4 py-3">
                <span
                  className={
                    "flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold " +
                    (stepState[i] === "running"
                      ? "bg-amber-300 text-[#0c1614]"
                      : stepState[i] === "done"
                        ? "bg-emerald-600 text-white"
                        : "bg-[#0c1614] text-white")
                  }
                >
                  {i + 1}
                </span>
                <div>
                  <div className="text-sm font-semibold text-ink">{label}</div>
                  <div className="text-[11px] uppercase tracking-wide text-muted">
                    {stepState[i] === "running" ? "In progress" : stepState[i] === "done" ? "Completed" : "Ready"}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <main className="px-4 py-6 sm:px-6">
        {demoMode ? (
          <div className="mb-4">
            <DemoBanner>Demo pipeline for the client walkthrough. Live fetch, classify, and email need environment credentials.</DemoBanner>
          </div>
        ) : null}
        {statusErr && <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{statusErr}</div>}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((c) => (
            <div key={c.label} className="bp-card rounded-2xl p-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{c.label}</div>
              <div className={"mt-2 font-display text-3xl " + c.tone}>{c.value ?? "—"}</div>
              <div className="mt-2 text-[11px] text-muted">{c.hint}</div>
            </div>
          ))}
        </section>

        <section className="bp-card mt-6 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">Step 1</div>
              <h2 className="font-display mt-1 text-2xl text-ink">Fetch from Facebook</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Pulls the 3 groups and 3 searches and saves new posts as Pending. Search results keep Facebook’s person/Page author type when it is available. Existing posts stay unchanged.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <label className="flex min-h-11 items-center gap-2 rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-muted">
                Posts per source
                <select
                  value={limit}
                  onChange={(e) => setLimit(Number(e.target.value))}
                  disabled={fetching}
                  className="bg-transparent font-semibold text-ink"
                >
                  {LIMITS.map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={runFetch}
                disabled={fetching || classifying || !sources.length}
                className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_rgba(15,92,86,0.25)] transition hover:bg-[#0c4b46] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {fetching ? "Fetching…" : "Run Step 1"}
              </button>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>Progress</span>
              <span>
                {fetchDone}/{sources.length || 6}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#e7eeeb]">
              <div className="h-full rounded-full bg-[#0f5c56] transition-all" style={{ width: fetchPct + "%" }} />
            </div>
          </div>

          <ul className="mt-4 grid gap-2 md:grid-cols-2">
            {sources.map((s, i) => {
              const row = rows[i] ?? { state: "idle" as RowState, detail: "Waiting" };
              return (
                <li key={s.index} className="flex items-start gap-3 rounded-2xl border border-[var(--bp-line)] bg-[#f8fbf9] px-3 py-3 text-sm">
                  <span className="mt-0.5 flex h-6 w-6 items-center justify-center">
                    {row.state === "running" ? <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[#0f5c56] border-t-transparent" /> : null}
                    {row.state === "done" ? <span className="font-bold text-emerald-600">✓</span> : null}
                    {row.state === "error" ? <span className="font-bold text-rose-600">✕</span> : null}
                    {row.state === "idle" ? <span className="h-2.5 w-2.5 rounded-full bg-slate-300" /> : null}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-ink">
                      {s.type === "search" ? "Search" : "Group"} · {s.name}
                    </div>
                    <div className={"mt-0.5 text-xs leading-5 " + (row.state === "error" ? "text-rose-600" : "text-muted")}>{row.detail}</div>
                  </div>
                </li>
              );
            })}
          </ul>
          {fetchMsg && <p className="mt-3 rounded-xl bg-[#eef6f4] px-3 py-2 text-sm text-ink">{fetchMsg}</p>}
        </section>

        <section className="bp-card mt-6 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal">Step 2</div>
              <h2 className="font-display mt-1 text-2xl text-ink">Enrich and classify</h2>
              <p className="mt-1 text-sm leading-6 text-muted">Classifies pending posts with Gemini, records whether the author is a person or a Facebook Page, and marks them Processed.</p>
            </div>
            <button
              onClick={runClassify}
              disabled={classifying || fetching}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0c1614] px-4 text-sm font-semibold text-white transition hover:bg-[#17302b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {classifying ? "Classifying…" : "Run Step 2"}
            </button>
          </div>
          <div className="mt-5">
            <div className="mb-1.5 flex justify-between text-xs text-muted">
              <span>Classified</span>
              <span>
                {classifyDone} / {classifyTotal || status?.pending || 0}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#e7eeeb]">
              <div className="h-full rounded-full bg-[#1a8a7e] transition-all" style={{ width: classifyPct + "%" }} />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">Negative {tally.negative}</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700">Positive {tally.positive}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">Neutral {tally.neutral}</span>
            <span className="rounded-full bg-zinc-100 px-2.5 py-1 font-semibold text-zinc-500">Irrelevant {tally.irrelevant}</span>
          </div>
          {classifyLog.length > 0 && (
            <ul className="mt-3 max-h-40 overflow-auto rounded-2xl bg-[#f4f7f5] p-3 text-xs leading-5 text-muted">
              {classifyLog.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          )}
          {classifyMsg && <p className="mt-3 rounded-xl bg-[#eef6f4] px-3 py-2 text-sm text-ink">{classifyMsg}</p>}
        </section>

        <section className="bp-card mt-6 rounded-2xl p-4 sm:p-5">
          <div className="max-w-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-700">Step 3</div>
            <h2 className="font-display mt-1 text-2xl text-ink">Send negative posts</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Sends processed negative posts that have not been emailed yet, via {status?.smtpUserMasked ?? "the configured Gmail"} SMTP.
              {status && !status.smtpConfigured ? " SMTP is not configured." : ""}
            </p>
          </div>
          <div className="mt-4 grid gap-3 lg:grid-cols-[1fr_auto_auto] lg:items-end">
            <label className="text-sm text-muted">
              Recipient email(s)
              <input
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="name@example.com, team@example.com"
                className="mt-1 min-h-11 w-full rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm text-ink"
              />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
              <input type="checkbox" checked={includeAlreadySent} onChange={(e) => setIncludeAlreadySent(e.target.checked)} className="h-4 w-4 accent-[#0f5c56]" />
              Include already emailed
            </label>
            <button
              onClick={runEmail}
              disabled={emailing || !status?.smtpConfigured}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white transition hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {emailing ? "Sending…" : "Run Step 3"}
            </button>
          </div>
          {emailMsg && <p className={"mt-3 rounded-xl px-3 py-2 text-sm " + (emailErr ? "bg-rose-50 text-rose-700" : "bg-[#eef6f4] text-ink")}>{emailMsg}</p>}
        </section>
      </main>
    </div>
  );
}
