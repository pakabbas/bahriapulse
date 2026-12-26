import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import type { Document } from "mongodb";

export const dynamic = "force-dynamic";

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const sentiment = sp.get("sentiment") || "all";
    const source = sp.get("source") || "all";
    const status = sp.get("status") || "all";
    const q = (sp.get("q") || "").trim();

    const db = await getDb();
    const col = db.collection("posts");

    const filter: Document = {};
    if (sentiment === "pending") filter.pipelineStatus = "pending";
    else if (["positive", "negative", "neutral", "irrelevant"].includes(sentiment)) filter.sentiment = sentiment;
    if (source !== "all") filter.sourceName = source;
    if (status === "open" || status === "addressed") filter.status = status;
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ text: rx }, { summary: rx }, { authorName: rx }, { category: rx }, { sourceName: rx }];
    }

    const [docs, sentAgg, srcAgg, statusAgg, meta, totalAll] = await Promise.all([
      col.find(filter).sort({ postedAt: -1 }).limit(500).toArray(),
      col.aggregate([{ $group: { _id: "$sentiment", n: { $sum: 1 } } }]).toArray(),
      col.aggregate([{ $group: { _id: { name: "$sourceName", type: "$sourceType" }, n: { $sum: 1 } } }, { $sort: { "_id.type": 1, "_id.name": 1 } }]).toArray(),
      col.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
      db.collection("meta").findOne({ _id: "sync" as unknown as never }),
      col.countDocuments(),
    ]);

    const pendingCount = await col.countDocuments({ pipelineStatus: "pending" });
    const counts = { total: totalAll, positive: 0, negative: 0, neutral: 0, irrelevant: 0, pending: pendingCount } as Record<string, number>;
    for (const s of sentAgg) if (typeof s._id === "string" && s._id in counts) counts[s._id] = s.n;
    const statusCounts = { open: 0, addressed: 0 };
    for (const s of statusAgg) if (s._id === "open" || s._id === "addressed") statusCounts[s._id as "open" | "addressed"] = s.n;

    const posts = docs.map((d) => ({
      _id: String(d._id),
      postUrl: d.postUrl,
      postId: d.postId ?? "",
      sourceType: d.sourceType,
      sourceName: d.sourceName,
      sourceUrl: d.sourceUrl,
      authorName: d.authorName,
      text: d.text ?? "",
      postedAt: d.postedAt ? new Date(d.postedAt).toISOString() : null,
      likesCount: d.likesCount ?? 0,
      commentsCount: d.commentsCount ?? 0,
      sharesCount: d.sharesCount ?? 0,
      sentiment: d.sentiment,
      summary: d.summary ?? "",
      category: d.category ?? "",
      status: d.status ?? "open",
      pipelineStatus: d.pipelineStatus === "pending" ? "pending" : "processed",
      emailedAt: d.emailedAt ? new Date(d.emailedAt).toISOString() : null,
      scrapedAt: d.scrapedAt ? new Date(d.scrapedAt).toISOString() : null,
    }));

    return NextResponse.json({
      posts,
      counts,
      sources: srcAgg.map((s) => ({ name: s._id.name, type: s._id.type, count: s.n })),
      statusCounts,
      lastSyncedAt: meta?.lastSyncedAt ? new Date(meta.lastSyncedAt).toISOString() : null,
      totalAll,
    });
  } catch (err) {
    console.error("GET /api/posts failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to load posts" }, { status: 500 });
  }
}
