"use client";

import { useState } from "react";
import { DemoBanner, PageHeader } from "../ui";

const TOGGLES = [
  { id: "email", label: "Email negative mentions", hint: "Send processed complaints to the social desk" },
  { id: "sla", label: "SLA breach alerts", hint: "Notify owners 30 minutes before breach" },
  { id: "pages", label: "Separate Facebook Pages", hint: "Keep ads and official pages out of resident queues" },
  { id: "digest", label: "Daily leadership digest", hint: "Morning summary of open cases and spikes" },
];

export default function SettingsPage() {
  const [on, setOn] = useState<Record<string, boolean>>({ email: true, sla: true, pages: true, digest: false });

  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Admin" title="Settings" description="Workspace preferences for listening, routing, and client reporting." />
      <div className="mt-5"><DemoBanner>Demo settings for the pitch. Live API keys stay in environment variables.</DemoBanner></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="bp-card rounded-2xl p-5">
          <h2 className="font-display text-2xl text-ink">Workspace</h2>
          <label className="mt-4 block text-sm text-muted">
            Desk name
            <input defaultValue="Bahria Town Karachi Social CRM" className="mt-1 min-h-11 w-full rounded-xl border border-[var(--bp-line)] px-3 text-sm text-ink" />
          </label>
          <label className="mt-3 block text-sm text-muted">
            Default SLA
            <select defaultValue="4h" className="mt-1 min-h-11 w-full rounded-xl border border-[var(--bp-line)] px-3 text-sm text-ink">
              <option value="2h">2 hours</option>
              <option value="4h">4 hours</option>
              <option value="8h">8 hours</option>
            </select>
          </label>
        </section>
        <section className="bp-card rounded-2xl p-5">
          <h2 className="font-display text-2xl text-ink">Automations</h2>
          <ul className="mt-4 space-y-3">
            {TOGGLES.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-[var(--bp-line)] px-3 py-3">
                <div>
                  <div className="text-sm font-semibold text-ink">{t.label}</div>
                  <div className="text-xs text-muted">{t.hint}</div>
                </div>
                <button
                  onClick={() => setOn((s) => ({ ...s, [t.id]: !s[t.id] }))}
                  className={"h-7 w-12 rounded-full transition " + (on[t.id] ? "bg-[#0f5c56]" : "bg-slate-300")}
                  aria-pressed={on[t.id]}
                >
                  <span className={"block h-6 w-6 rounded-full bg-white transition " + (on[t.id] ? "translate-x-5" : "translate-x-0.5")} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
