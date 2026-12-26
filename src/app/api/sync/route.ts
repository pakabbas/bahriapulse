import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { classifyPosts } from "@/lib/gemini";
import { detectAuthorFromScrape, preferAuthorType, type AuthorType } from "@/lib/author";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

const GROUPS = [
  "https://www.facebook.com/groups/902986880671054/",
  "https://www.facebook.com/groups/BTKHI/",
  "https://www.facebook.com/groups/bahriatownlocalskarachi",
];
const PER_GROUP = 5;

type Raw = Record<string, unknown>;

interface Norm {
  postUrl: string;
  postId: string;
  sourceType: "group";
  sourceName: string;
  sourceUrl: string;
  authorName: string;
  authorType: AuthorType;
  authorUrl: string | null;
  text: string;
  postedAt: Date | null;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  scrapedAt: Date;
}

async function apify(path: string, init?: RequestInit) {
  const token = process.env.APIFY_API_TOKEN;
  const res = await fetch("https://api.apify.com/v2" + path, {
    ...init,
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Apify " + path.split("?")[0] + " -> HTTP " + res.status);
  return res.json();
}

function normalize(it: Raw, src: string, scrapedAt: Date): Norm | null {
  const url = typeof it.url === "string" ? it.url : null;
  if (!url) return null;
  let text = typeof it.text === "string" ? it.text.trim() : "";
  if (!text) {
    const atts = Array.isArray(it.attachments) ? (it.attachments as Raw[]) : [];
    const kinds = atts.map((a) => a.__typename).filter(Boolean);
    text = kinds.length ? "[" + kinds.join("/") + " post with no caption]" : "[Post with no text]";
  }
  const author = detectAuthorFromScrape(it, "group");
  return {
    postUrl: url,
    postId: String(it.legacyId ?? it.id ?? ""),
    sourceType: "group",
    sourceName: typeof it.groupTitle === "string" && it.groupTitle ? it.groupTitle : src,
    sourceUrl: src,
    authorName: author.authorName,
    authorType: author.authorType,
    authorUrl: author.authorUrl,
    text,
    postedAt: typeof it.time === "string" ? new Date(it.time) : null,
    likesCount: Number(it.likesCount ?? 0),
    commentsCount: Number(it.commentsCount ?? 0),
    sharesCount: Number(it.sharesCount ?? 0),
    scrapedAt,
  };
}

export async function POST() {
  if (!process.env.APIFY_API_TOKEN) return NextResponse.json({ error: "Could not sync mentions right now" }, { status: 500 });
  const started = Date.now();
  try {
    // One run per group so the 5-post limit applies to each group; each run is capped at $0.05.
    const runs = await Promise.all(
      GROUPS.map(async (url) => {
        const d = await apify("/acts/apify~facebook-groups-scraper/runs?maxTotalChargeUsd=0.05", {
          method: "POST",
          body: JSON.stringify({ startUrls: [{ url }], resultsLimit: PER_GROUP, viewOption: "CHRONOLOGICAL" }),
        });
        return { url, id: d.data.id as string, datasetId: d.data.defaultDatasetId as string, status: d.data.status as string };
      })
    );

    const deadline = Date.now() + 200_000;
    while (Date.now() < deadline) {
      let pending = false;
      for (const r of runs) {
        if (["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(r.status)) continue;
        const d = await apify("/actor-runs/" + r.id);
        r.status = d.data.status;
        if (!["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"].includes(r.status)) pending = true;
      }
      if (!pending) break;
      await new Promise((res) => setTimeout(res, 3000));
    }

    const scrapedAt = new Date();
    const perGroup: Record<string, { status: string; fetched: number }> = {};
    const all: Norm[] = [];
    for (const r of runs) {
      let items: Raw[] = [];
      try {
        items = (await apify("/datasets/" + r.datasetId + "/items?clean=1")) as Raw[];
      } catch {
        items = [];
      }
      const norm = items.map((it) => normalize(it, r.url, scrapedAt)).filter((x): x is Norm => !!x);
      perGroup[r.url] = { status: r.status, fetched: norm.length };
      all.push(...norm);
    }

    const seen = new Set<string>();
    const unique = all.filter((p) => !seen.has(p.postUrl) && seen.add(p.postUrl));

    const db = await getDb();
    const col = db.collection("posts");
    const existing = new Set(
      (await col.find({ postUrl: { $in: unique.map((p) => p.postUrl) } }, { projection: { postUrl: 1 } }).toArray()).map((d) => d.postUrl as string)
    );
    const fresh = unique.filter((p) => !existing.has(p.postUrl));
    const cls = await classifyPosts(
      fresh.map((p) => ({
        authorName: p.authorName,
        text: p.text,
        authorType: p.authorType,
      }))
    );

    let inserted = 0;
    if (fresh.length) {
      const res = await col.bulkWrite(
        fresh.map((p, i) => ({
          updateOne: {
            filter: { postUrl: p.postUrl },
            update: { $setOnInsert: { ...p, ...cls[i], authorType: preferAuthorType(p.authorType, cls[i]?.authorType), classifierInput: "content-only-v1", status: "open", firstSeenAt: new Date() } },
            upsert: true,
          },
        }))
      );
      inserted = res.upsertedCount;
    }
    // Refresh engagement counts on posts we already had.
    const known = unique.filter((p) => existing.has(p.postUrl));
    if (known.length) {
      await col.bulkWrite(
        known.map((p) => ({
          updateOne: {
            filter: { postUrl: p.postUrl },
            update: { $set: { likesCount: p.likesCount, commentsCount: p.commentsCount, sharesCount: p.sharesCount, scrapedAt } },
          },
        }))
      );
    }
    await db.collection("meta").updateOne(
      { _id: "sync" as unknown as never },
      { $set: { lastSyncedAt: new Date(), lastSyncSource: "dashboard-sync", lastSyncNewPosts: inserted } },
      { upsert: true }
    );

    return NextResponse.json({
      ok: true,
      fetched: unique.length,
      newPosts: inserted,
      alreadyStored: known.length,
      perGroup,
      tookMs: Date.now() - started,
    });
  } catch (err) {
    console.error("POST /api/sync failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not sync mentions right now" }, { status: 500 });
  }
}
