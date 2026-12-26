import { DEMO_REPORTS, DEMO_TREND } from "@/lib/demo-crm";
import { DemoBanner, PageHeader } from "../ui";

export default function ReportsPage() {
  const max = Math.max(...DEMO_TREND.map((d) => d.mentions));
  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Insights" title="Reports" description="Weekly listening and case performance for management reviews." />
      <div className="mt-5"><DemoBanner /></div>
      <section className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {DEMO_REPORTS.map((r) => (
          <div key={r.label} className="bp-card rounded-2xl p-4">
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted">{r.label}</div>
            <div className="font-display mt-2 text-3xl text-ink">{r.value}</div>
            <div className="mt-2 text-xs text-muted">{r.note}</div>
          </div>
        ))}
      </section>
      <section className="bp-card mt-4 rounded-2xl p-5">
        <h2 className="font-display text-2xl text-ink">Mentions vs complaints</h2>
        <div className="mt-5 space-y-3">
          {DEMO_TREND.map((d) => (
            <div key={d.day} className="grid grid-cols-[3rem_1fr_auto] items-center gap-3 text-sm">
              <span className="font-semibold text-muted">{d.day}</span>
              <div className="h-3 overflow-hidden rounded-full bg-[#e7eeeb]">
                <div className="h-full rounded-full bg-[#0f5c56]" style={{ width: `${(d.mentions / max) * 100}%` }} />
              </div>
              <span className="text-muted">{d.mentions} / {d.negative} neg</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
