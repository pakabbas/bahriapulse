"use client";

import { useState } from "react";
import { DEMO_INBOX } from "@/lib/demo-crm";
import { DemoBanner, PageHeader, Pill } from "../ui";

export default function InboxPage() {
  const [active, setActive] = useState(0);
  const [read, setRead] = useState<Record<number, boolean>>({});
  const item = DEMO_INBOX[active];
  const unread = item.unread && !read[active];

  return (
    <div className="px-4 py-6 sm:px-6">
      <PageHeader eyebrow="CRM" title="Inbox" description="A shared social desk inbox for mentions, resident follow-ups, and internal escalations." />
      <div className="mt-5"><DemoBanner /></div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(16rem,22rem)_1fr]">
        <div className="bp-card overflow-hidden rounded-2xl">
          {DEMO_INBOX.map((m, i) => {
            const isUnread = m.unread && !read[i];
            return (
              <button
                key={m.subject}
                onClick={() => {
                  setActive(i);
                  setRead((s) => ({ ...s, [i]: true }));
                }}
                className={"block w-full border-b border-[var(--bp-line)] px-4 py-3 text-left " + (i === active ? "bg-[#eef6f4]" : "bg-white")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={"text-sm " + (isUnread ? "font-bold text-ink" : "font-medium text-ink")}>{m.from}</span>
                  <span className="text-[11px] text-muted">{m.time}</span>
                </div>
                <div className="mt-1 truncate text-sm text-ink">{m.subject}</div>
                <div className="mt-1 truncate text-xs text-muted">{m.preview}</div>
              </button>
            );
          })}
        </div>
        <article className="bp-card rounded-2xl p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Pill>{item.tag}</Pill>
            {unread ? <Pill tone="amber">Unread</Pill> : <Pill tone="emerald">Opened</Pill>}
          </div>
          <h2 className="font-display mt-3 text-3xl text-ink">{item.subject}</h2>
          <p className="mt-2 text-sm text-muted">From {item.from} · {item.time} ago</p>
          <p className="mt-5 text-[15px] leading-7 text-ink">{item.body}</p>
          <p className="mt-4 text-sm leading-6 text-muted">
            Demo thread body for the pitch. In the live product this pane would show the Facebook post, case history, and reply macros.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <button className="min-h-11 rounded-xl bg-[#0f5c56] px-4 text-sm font-semibold text-white">Create case</button>
            <button className="min-h-11 rounded-xl border border-[var(--bp-line)] px-4 text-sm font-semibold text-ink">Assign owner</button>
          </div>
        </article>
      </div>
    </div>
  );
}
