"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function Nav() {
  const pathname = usePathname();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/pipeline/status", { cache: "no-store" });
        if (!res.ok) return;
        const j = await res.json();
        if (alive) setPending(Number(j.pending) || 0);
      } catch {
        // ignore
      }
    }
    load();
    const t = setInterval(load, 20000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pathname]);

  const link = (href: string, label: string, badge?: number) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        href={href}
        className={
          "inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition " +
          (active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900")
        }
      >
        {label}
        {badge && badge > 0 ? (
          <span className={"rounded-full px-1.5 py-0.5 text-[11px] font-bold " + (active ? "bg-amber-400 text-slate-900" : "bg-amber-100 text-amber-800")}>
            {badge}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <nav className="border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-2 sm:px-6">
        <Link href="/" className="mr-2 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-600 to-indigo-700 text-xs font-bold text-white">BP</span>
          <span className="text-sm font-bold text-slate-900">BahriaPulse</span>
        </Link>
        {link("/", "Dashboard")}
        {link("/pipeline", "Pipeline", pending)}
      </div>
    </nav>
  );
}
