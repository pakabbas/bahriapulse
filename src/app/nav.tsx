"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

function PulseMark() {
  return (
    <span className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1a8a7e] to-[#0c1614] shadow-[0_8px_20px_rgba(15,92,86,0.35)]">
      <span className="bp-pulse absolute inset-0 rounded-2xl bg-[#1a8a7e]/40" />
      <svg viewBox="0 0 24 24" className="relative h-4 w-4 text-white" fill="none" aria-hidden>
        <path d="M3 12h3.2l1.8-5.5 3.2 11 2.2-7.2L15.2 12H21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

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

  const items = [
    { href: "/", label: "Dashboard", hint: "Listen" },
    { href: "/pipeline", label: "Pipeline", hint: "Run", badge: pending },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0c1614]/92 text-white backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <PulseMark />
            <span className="leading-tight">
              <span className="font-display block text-[1.15rem] tracking-tight">BahriaPulse</span>
              <span className="hidden text-[11px] uppercase tracking-[0.18em] text-white/50 sm:block">Social listening</span>
            </span>
          </Link>

          <nav className="ml-auto hidden items-center gap-1 md:flex">
            {items.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={
                    "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold transition " +
                    (active ? "bg-white text-[#0c1614]" : "text-white/70 hover:bg-white/10 hover:text-white")
                  }
                >
                  {item.label}
                  {item.badge && item.badge > 0 ? (
                    <span className={"rounded-full px-1.5 py-0.5 text-[11px] font-bold " + (active ? "bg-amber-400 text-[#0c1614]" : "bg-amber-300 text-[#0c1614]")}>
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:hidden">
            {pending > 0 ? (
              <Link href="/pipeline" className="rounded-full bg-amber-300 px-2.5 py-1 text-[11px] font-bold text-[#0c1614]">
                {pending} pending
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/80">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Live
              </span>
            )}
          </div>
        </div>
      </header>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0c1614]/95 px-4 pb-[max(0.65rem,env(safe-area-inset-bottom))] pt-2 text-white backdrop-blur-xl md:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-2 gap-2">
          {items.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  "flex min-h-12 flex-col items-center justify-center rounded-2xl text-xs font-semibold transition " +
                  (active ? "bg-white text-[#0c1614]" : "bg-white/5 text-white/75")
                }
              >
                <span>{item.label}</span>
                <span className={"text-[10px] font-medium " + (active ? "text-[#0c1614]/60" : "text-white/40")}>
                  {item.badge && item.badge > 0 ? item.badge + " waiting" : item.hint}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
