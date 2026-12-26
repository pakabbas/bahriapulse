"use client";

import { useMemo, useState } from "react";
import { DEMO_CONTACTS } from "@/lib/demo-crm";
import { DemoBanner, PageHeader, Pill } from "../ui";

export default function ContactsPage() {
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const rows = useMemo(
    () => DEMO_CONTACTS.filter((c) => (type === "all" || c.type === type) && (!q || c.name.toLowerCase().includes(q.toLowerCase()))),
    [q, type]
  );

  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="CRM" title="Contacts" description="Residents and Facebook Pages in one directory, with precinct, case history, and last sentiment." />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search contacts…" className="min-h-11 flex-1 rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm" />
        <select value={type} onChange={(e) => setType(e.target.value)} className="min-h-11 rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm">
          <option value="all">People and Pages</option>
          <option value="Person">People</option>
          <option value="Page">Facebook Pages</option>
        </select>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((c) => (
          <article key={c.name} className="bp-card rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-ink">{c.name}</div>
                <div className="text-xs text-muted">{c.precinct} · {c.phone}</div>
              </div>
              <Pill tone={c.type === "Page" ? "indigo" : "slate"}>{c.type}</Pill>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted">{c.cases} cases</span>
              <Pill tone={c.sentiment === "Negative" ? "rose" : "slate"}>{c.sentiment}</Pill>
            </div>
            <div className="mt-2 text-xs text-muted">Last seen {c.lastSeen}</div>
          </article>
        ))}
      </div>
    </div>
  );
}
