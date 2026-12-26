import { DEMO_ACTIVITY } from "@/lib/demo-crm";
import { DemoBanner, PageHeader } from "../ui";

export default function ActivityPage() {
  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Admin" title="Activity" description="Audit trail of assignments, pipeline runs, and case updates." />
      <div className="mt-5"><DemoBanner /></div>
      <ol className="bp-card mt-4 rounded-2xl p-5">
        {DEMO_ACTIVITY.map((a, i) => (
          <li key={a.time + a.action} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span className="mt-1 h-3 w-3 rounded-full bg-[#0f5c56]" />
              {i < DEMO_ACTIVITY.length - 1 ? <span className="w-px flex-1 bg-[var(--bp-line)]" /> : null}
            </div>
            <div className="pb-5">
              <div className="text-sm font-semibold text-ink">{a.action}</div>
              <div className="text-xs text-muted">{a.who} · {a.time}</div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
