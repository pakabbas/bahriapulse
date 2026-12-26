"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Activity,
  Bell,
  Briefcase,
  ChartColumn,
  Contact,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Settings,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { logout } from "./actions/auth";

const NAV = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/listening", label: "Mentions", icon: Radio },
      { href: "/pipeline", label: "Pipeline", icon: Workflow },
    ],
  },
  {
    label: "CRM",
    items: [
      { href: "/inbox", label: "Inbox", icon: Inbox },
      { href: "/cases", label: "Cases", icon: Briefcase },
      { href: "/contacts", label: "Contacts", icon: Contact },
    ],
  },
  {
    label: "Insights",
    items: [
      { href: "/reports", label: "Reports", icon: ChartColumn },
      { href: "/alerts", label: "Alerts", icon: Bell },
      { href: "/sources", label: "Sources", icon: Globe },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/team", label: "Team", icon: Users },
      { href: "/activity", label: "Activity", icon: Activity },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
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

  const sidebar = (
    <div className="flex h-full flex-col bg-[#0c1614] text-white">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1a8a7e] to-[#17302b] text-sm font-bold">BP</span>
        <div>
          <div className="font-display text-lg leading-none">BahriaPulse</div>
          <div className="mt-1 text-[11px] uppercase tracking-[0.18em] text-white/45">Resident CRM</div>
        </div>
      </div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-6">
        {NAV.map((group) => (
          <div key={group.label}>
            <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35">{group.label}</div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition " +
                      (active ? "bg-white text-[#0c1614]" : "text-white/70 hover:bg-white/10 hover:text-white")
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span className="flex-1">{item.label}</span>
                    {item.href === "/pipeline" && pending > 0 ? (
                      <span className="rounded-full bg-amber-300 px-1.5 py-0.5 text-[11px] font-bold text-[#0c1614]">{pending}</span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 px-5 py-4 text-xs text-white/50">
        Demo CRM for Bahria Town social operations
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#eef3f0]">
      <aside className="sticky top-0 hidden h-screen w-[260px] shrink-0 lg:block">{sidebar}</aside>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="relative h-full w-[260px]">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-[var(--bp-line)] bg-white/85 backdrop-blur-xl">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
            <button
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--bp-line)] lg:hidden"
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Close menu" : "Open menu"}
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink">Bahria Town Karachi · Social CRM</div>
              <div className="truncate text-xs text-muted">Listen, triage, assign, and close resident issues</div>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Link href="/cases" className="hidden min-h-10 items-center rounded-xl bg-[#0f5c56] px-3 text-sm font-semibold text-white sm:inline-flex">
                New case
              </Link>
              <Link href="/alerts" className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--bp-line)] bg-white" aria-label="Alerts">
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-rose-500" />
              </Link>
              <div className="hidden items-center gap-2 rounded-full border border-[var(--bp-line)] bg-white py-1 pl-1 pr-3 sm:flex">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0c1614] text-xs font-bold text-white">SI</span>
                <span className="text-xs font-semibold text-ink">Sidra</span>
              </div>
              <form action={logout}>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--bp-line)] bg-white px-3 text-sm font-semibold text-ink"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </form>
            </div>
          </div>
        </header>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
