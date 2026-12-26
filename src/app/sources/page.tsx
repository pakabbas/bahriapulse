import { DEMO_SOURCES } from "@/lib/demo-crm";
import { DemoBanner, PageHeader, Pill } from "../ui";

export default function SourcesPage() {
  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Insights" title="Sources" description="Facebook groups and public searches feeding the listening CRM." />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {DEMO_SOURCES.map((s) => (
          <article key={s.name} className="bp-card rounded-2xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-ink">{s.name}</div>
                <div className="text-xs text-muted">{s.type}</div>
              </div>
              <Pill tone={s.health === "Active" ? "emerald" : "amber"}>{s.health}</Pill>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-[#f7faf8] p-3">
                <div className="text-xs text-muted">Posts</div>
                <div className="font-display text-2xl text-ink">{s.posts}</div>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <div className="text-xs text-rose-700">Negative</div>
                <div className="font-display text-2xl text-rose-700">{s.negative}</div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
