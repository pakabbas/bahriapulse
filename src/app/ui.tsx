import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal">{eyebrow}</p>
        <h1 className="font-display mt-1 text-3xl tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted sm:text-[15px]">{description}</p>
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function FigureSkeleton({ className = "h-8 w-16" }: { className?: string }) {
  return <span className={"bp-skeleton inline-block rounded-md " + className} aria-hidden />;
}

export function DemoBanner({ children }: { children?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
      {children ?? "Live Facebook listening Alerts..."}
    </div>
  );
}

export function Pill({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "rose" | "emerald" | "amber" | "teal" | "indigo" }) {
  const map = {
    slate: "bg-slate-100 text-slate-700",
    rose: "bg-rose-50 text-rose-700",
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-800",
    teal: "bg-[#eef6f4] text-teal",
    indigo: "bg-indigo-50 text-indigo-700",
  };
  return <span className={"inline-flex rounded-full px-2.5 py-1 text-xs font-semibold " + map[tone]}>{children}</span>;
}

export function GhostLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center rounded-xl border border-[var(--bp-line)] bg-white px-4 text-sm font-semibold text-ink hover:bg-[#f7faf8]">
      {children}
    </Link>
  );
}

export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white hover:bg-[#0c4b46]">
      {children}
    </Link>
  );
}
