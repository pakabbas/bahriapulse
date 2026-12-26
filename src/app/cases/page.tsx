"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DEMO_CASES } from "@/lib/demo-crm";
import { DemoBanner, PageHeader, Pill } from "../ui";

export default function CasesPage() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const rows = useMemo(
    () =>
      DEMO_CASES.filter((c) => (status === "all" || c.status === status) && (!q || (c.title + c.resident + c.id).toLowerCase().includes(q.toLowerCase()))),
    [q, status]
  );

  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="CRM" title="Cases" description="Turn negative mentions into owned resident cases with precinct, SLA, and assignee." />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cases…" className="min-h-11 flex-1 rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm" />
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="min-h-11 rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm">
          <option value="all">All statuses</option>
          {["Open", "In progress", "Escalated", "Waiting", "Resolved"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <div className="bp-card mt-4 overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[#f7faf8] text-xs uppercase tracking-wide text-muted">
              <tr>
                {["ID", "Issue", "Resident", "Precinct", "Priority", "Status", "Owner", "SLA"].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-[var(--bp-line)] hover:bg-[#f7faf8]">
                  <td className="px-4 py-3 font-semibold text-ink">
                    <Link href={`/cases/${c.id}`} className="text-teal hover:underline">{c.id}</Link>
                  </td>
                  <td className="px-4 py-3 text-ink">
                    <Link href={`/cases/${c.id}`} className="hover:underline">{c.title}</Link>
                  </td>
                  <td className="px-4 py-3 text-muted">{c.resident}</td>
                  <td className="px-4 py-3 text-muted">{c.precinct}</td>
                  <td className="px-4 py-3"><Pill tone={c.priority === "Critical" || c.priority === "High" ? "rose" : "amber"}>{c.priority}</Pill></td>
                  <td className="px-4 py-3"><Pill tone={c.status === "Resolved" ? "emerald" : "teal"}>{c.status}</Pill></td>
                  <td className="px-4 py-3 text-muted">{c.owner}</td>
                  <td className="px-4 py-3 text-muted">{c.sla}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {rows.length === 0 ? <div className="px-4 py-8 text-center text-sm text-muted">No demo cases match this filter.</div> : null}
      </div>
    </div>
  );
}
