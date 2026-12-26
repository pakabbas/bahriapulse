import { DEMO_TEAM } from "@/lib/demo-crm";
import { DemoBanner, PageHeader, Pill } from "../ui";

export default function TeamPage() {
  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="Admin" title="Team" description="Social desk owners, precinct officers, and current case load." />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {DEMO_TEAM.map((m) => (
          <article key={m.name} className="bp-card rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0c1614] text-sm font-bold text-white">
                {m.name.split(" ").map((p) => p[0]).join("")}
              </span>
              <div>
                <div className="font-semibold text-ink">{m.name}</div>
                <div className="text-xs text-muted">{m.role}</div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-muted">{m.load} open · {m.resolved} resolved</span>
              <Pill tone={m.status === "Online" ? "emerald" : m.status === "In field" ? "teal" : "amber"}>{m.status}</Pill>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
