import Link from "next/link";
import { notFound } from "next/navigation";
import { DEMO_CASES } from "@/lib/demo-crm";
import { DemoBanner, GhostLink, PageHeader, Pill } from "../../ui";

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = DEMO_CASES.find((c) => c.id === id);
  if (!item) notFound();

  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader
        eyebrow="CRM · Case"
        title={item.title}
        description={`${item.id} · ${item.resident} · ${item.precinct}`}
        actions={<GhostLink href="/cases">Back to cases</GhostLink>}
      />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
        <section className="bp-card rounded-2xl p-5">
          <div className="flex flex-wrap gap-2">
            <Pill tone={item.priority === "Critical" || item.priority === "High" ? "rose" : "amber"}>{item.priority}</Pill>
            <Pill tone={item.status === "Resolved" ? "emerald" : "teal"}>{item.status}</Pill>
            <Pill>{item.channel}</Pill>
          </div>
          <h2 className="font-display mt-4 text-2xl text-ink">Case notes</h2>
          <p className="mt-3 text-[15px] leading-7 text-ink">{item.notes}</p>
          <div className="mt-6 rounded-2xl border border-[var(--bp-line)] bg-[#f7faf8] p-4 text-sm text-muted">
            Demo timeline: mention captured → AI classified as complaint → case opened → owner {item.owner}. Live Facebook threads stay on Mentions.
          </div>
        </section>
        <aside className="bp-card rounded-2xl p-5">
          <h2 className="font-display text-2xl text-ink">Ownership</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Owner</dt><dd className="font-semibold text-ink">{item.owner}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">SLA</dt><dd className="font-semibold text-ink">{item.sla}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Precinct</dt><dd className="font-semibold text-ink">{item.precinct}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Resident</dt><dd className="font-semibold text-ink">{item.resident}</dd></div>
          </dl>
          <div className="mt-6 flex flex-col gap-2">
            <Link href="/inbox" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white">Open inbox thread</Link>
            <Link href="/listening" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--bp-line)] px-4 text-sm font-semibold text-ink">View related mentions</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
