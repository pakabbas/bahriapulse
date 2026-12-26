import { DEMO_ALERTS } from "@/lib/demo-crm";
import { DemoBanner, PageHeader, Pill } from "../ui";

export default function AlertsPage() {
  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Insights" title="Alerts" description="Escalation rules for complaint spikes, SLA risk, and pipeline backlog." />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 grid gap-3">
        {DEMO_ALERTS.map((a) => (
          <article key={a.title} className="bp-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="font-semibold text-ink">{a.title}</div>
              <p className="mt-1 text-sm text-muted">{a.detail}</p>
            </div>
            <div className="flex items-center gap-2">
              <Pill tone={a.severity === "Critical" || a.severity === "High" ? "rose" : a.severity === "Medium" ? "amber" : "slate"}>{a.severity}</Pill>
              <span className="text-xs text-muted">{a.time}</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
