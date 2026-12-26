"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DEMO_ACTIVITY, DEMO_CASES, DEMO_KPIS, DEMO_TREND } from "@/lib/demo-crm";
import type { PostsResponse } from "@/lib/types";
import { FigureSkeleton, GhostLink, PageHeader, Pill, PrimaryLink } from "./ui";

export default function Overview() {
  const [live, setLive] = useState<PostsResponse | null>(null);
  const [mentionsReady, setMentionsReady] = useState(false);
  const [mentionsFailed, setMentionsFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/api/posts", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("unavailable"))))
      .then((j) => {
        if (!alive) return;
        setLive(j as PostsResponse);
        setMentionsFailed(false);
        setMentionsReady(true);
      })
      .catch(() => {
        if (!alive) return;
        setLive(null);
        setMentionsFailed(true);
        setMentionsReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const maxMentions = Math.max(...DEMO_TREND.map((d) => d.mentions));

  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader
        eyebrow="Command center"
        title="Operations overview"
        description="A single view of resident mentions, open cases, SLA risk, and team workload for the Bahria Town social desk."
        actions={
          <>
            <GhostLink href="/listening">Open mentions</GhostLink>
            <PrimaryLink href="/cases">Review cases</PrimaryLink>
          </>
        }
      />


      <section className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Stored mentions", value: live?.totalAll, note: "Live listening store", live: true },
          { label: "Negative mentions", value: live?.counts.negative, note: "Need a response", live: true },
          { label: "Pending review", value: live?.counts.pending, note: "Pipeline queue", live: true },
          { label: "Open resident cases", value: DEMO_CASES.filter((c) => c.status !== "Resolved").length, note: "Demo CRM", live: false },
        ].map((k) => (
          <div key={k.label} className="bp-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{k.label}</div>
            <div className="font-display mt-2 text-3xl text-ink">
              {k.live && !mentionsReady ? (
                <FigureSkeleton className="h-8 w-16" />
              ) : k.live && (mentionsFailed || k.value == null) ? (
                <span className="text-lg text-muted">Unavailable</span>
              ) : (
                k.value
              )}
            </div>
            <div className="mt-2 text-xs text-muted">{k.live && !mentionsReady ? <FigureSkeleton className="h-3 w-24" /> : k.note}</div>
          </div>
        ))}
      </section>

      <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {DEMO_KPIS.map((k) => (
          <div key={k.label} className="bp-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{k.label}</div>
            <div className="font-display mt-2 text-3xl text-ink">{k.value}</div>
            <div className="mt-2 text-xs font-medium text-teal">{k.delta}</div>
          </div>
        ))}
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="bp-card rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-ink">Mention trend</h2>
            <Pill>Demo week</Pill>
          </div>
          <div className="mt-5 flex h-48 items-end gap-3">
            {DEMO_TREND.map((d) => (
              <div key={d.day} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end justify-center gap-1">
                  <div className="w-3 rounded-t-md bg-[#0f5c56]" style={{ height: `${(d.mentions / maxMentions) * 100}%` }} />
                  <div className="w-3 rounded-t-md bg-rose-400" style={{ height: `${(d.negative / maxMentions) * 100}%` }} />
                </div>
                <span className="text-[11px] font-semibold text-muted">{d.day}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-[#0f5c56]" /> Mentions</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" /> Negative</span>
          </div>
        </div>

        <div className="bp-card rounded-2xl p-5">
          <h2 className="font-display text-2xl text-ink">Priority queue</h2>
          <ul className="mt-4 space-y-3">
            {DEMO_CASES.filter((c) => c.status !== "Resolved").slice(0, 4).map((c) => (
              <li key={c.id} className="rounded-xl border border-[var(--bp-line)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted">{c.id}</span>
                  <Pill tone={c.priority === "Critical" || c.priority === "High" ? "rose" : "amber"}>{c.priority}</Pill>
                </div>
                <Link href={`/cases/${c.id}`} className="mt-1 block text-sm font-semibold text-ink hover:underline">{c.title}</Link>
                <div className="mt-1 text-xs text-muted">{c.precinct} · {c.owner} · SLA {c.sla}</div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mt-5 grid gap-4 xl:grid-cols-2">
        <div className="bp-card overflow-hidden rounded-2xl">
          <div className="border-b border-[var(--bp-line)] px-5 py-4">
            <h2 className="font-display text-2xl text-ink">Open cases</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[#f7faf8] text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-5 py-3 font-semibold">Case</th>
                  <th className="px-5 py-3 font-semibold">Resident</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Owner</th>
                </tr>
              </thead>
              <tbody>
                {DEMO_CASES.slice(0, 5).map((c) => (
                  <tr key={c.id} className="border-t border-[var(--bp-line)]">
                    <td className="px-5 py-3 font-medium text-ink">
                      <Link href={`/cases/${c.id}`} className="hover:underline">{c.title}</Link>
                    </td>
                    <td className="px-5 py-3 text-muted">{c.resident}</td>
                    <td className="px-5 py-3"><Pill tone={c.status === "Escalated" ? "rose" : "teal"}>{c.status}</Pill></td>
                    <td className="px-5 py-3 text-muted">{c.owner}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bp-card rounded-2xl p-5">
          <h2 className="font-display text-2xl text-ink">Latest activity</h2>
          <ul className="mt-4 space-y-3">
            {DEMO_ACTIVITY.map((a) => (
              <li key={a.time + a.action} className="flex gap-3">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#1a8a7e]" />
                <div>
                  <div className="text-sm font-semibold text-ink">{a.action}</div>
                  <div className="text-xs text-muted">{a.who} · {a.time}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
