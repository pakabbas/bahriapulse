import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { resolveAuthorType, type AuthorType } from "@/lib/author";
import { resolvePostType } from "@/lib/post-type";
import type { Document } from "mongodb";

export const dynamic = "force-dynamic";

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function authorTypeOf(d: Document): AuthorType {
  return resolveAuthorType({
    stored: d.authorType,
    authorName: typeof d.authorName === "string" ? d.authorName : "",
    authorUrl: typeof d.authorUrl === "string" ? d.authorUrl : null,
    postUrl: typeof d.postUrl === "string" ? d.postUrl : "",
  });
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const sentiment = sp.get("sentiment") || "all";
    const source = sp.get("source") || "all";
    const status = sp.get("status") || "all";
    const authorType = sp.get("authorType") || "all";
    const postType = sp.get("postType") || "all";
    const from = sp.get("from") || "";
    const to = sp.get("to") || "";
    const q = (sp.get("q") || "").trim();

    const db = await getDb();
    const col = db.collection("posts");

    const missing = await col
      .find({ $or: [{ authorType: { $exists: false } }, { authorType: null }, { authorType: "" }] })
      .project({ authorName: 1, authorUrl: 1, postUrl: 1, authorType: 1 })
      .toArray();
    if (missing.length) {
      await col.bulkWrite(
        missing.map((d) => ({
          updateOne: { filter: { _id: d._id }, update: { $set: { authorType: authorTypeOf(d) } } },
        })),
        { ordered: false }
      );
    }

    const missingPostType = await col
      .find({
        sentiment: { $in: ["positive", "negative", "neutral", "irrelevant"] },
        $or: [{ postType: { $exists: false } }, { postType: null }, { postType: "" }],
      })
      .project({ sentiment: 1, category: 1, text: 1, summary: 1, authorType: 1, postType: 1, pipelineStatus: 1 })
      .toArray();
    if (missingPostType.length) {
      await col.bulkWrite(
        missingPostType.map((d) => ({
          updateOne: {
            filter: { _id: d._id },
            update: {
              $set: {
                postType: resolvePostType({
                  stored: d.postType,
                  sentiment: typeof d.sentiment === "string" ? d.sentiment : null,
                  category: typeof d.category === "string" ? d.category : "",
                  text: typeof d.text === "string" ? d.text : "",
                  summary: typeof d.summary === "string" ? d.summary : "",
                  authorType: authorTypeOf(d),
                  pending: d.pipelineStatus === "pending",
                }),
              },
            },
          },
        })),
        { ordered: false }
      );
    }

    const filter: Document = {};
    if (sentiment === "pending") filter.pipelineStatus = "pending";
    else if (["positive", "negative", "neutral", "irrelevant"].includes(sentiment)) filter.sentiment = sentiment;
    if (source !== "all") filter.sourceName = source;
    if (status === "open" || status === "addressed") filter.status = status;
    const fromDate = from ? new Date(from) : null;
    const toDate = to ? new Date(to) : null;
    if ((fromDate && !isNaN(fromDate.getTime())) || (toDate && !isNaN(toDate.getTime()))) {
      const postedAt: Document = {};
      if (fromDate && !isNaN(fromDate.getTime())) postedAt.$gte = fromDate;
      if (toDate && !isNaN(toDate.getTime())) postedAt.$lte = toDate;
      filter.postedAt = postedAt;
    }
    if (q) {
      const rx = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ text: rx }, { summary: rx }, { authorName: rx }, { category: rx }, { sourceName: rx }, { postType: rx }];
    }

    const [rawDocs, sentAgg, srcAgg, statusAgg, authorDocs, postTypeDocs, meta, totalAll] = await Promise.all([
      col.find(filter).sort({ postedAt: -1 }).limit(1000).toArray(),
      col.aggregate([{ $group: { _id: "$sentiment", n: { $sum: 1 } } }]).toArray(),
      col.aggregate([{ $group: { _id: { name: "$sourceName", type: "$sourceType" }, n: { $sum: 1 } } }, { $sort: { "_id.type": 1, "_id.name": 1 } }]).toArray(),
      col.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
      col.find({}, { projection: { authorType: 1, authorName: 1, authorUrl: 1, postUrl: 1 } }).toArray(),
      col.find({}, { projection: { postType: 1, sentiment: 1, category: 1, text: 1, summary: 1, authorType: 1, pipelineStatus: 1, authorName: 1, authorUrl: 1, postUrl: 1 } }).toArray(),
      db.collection("meta").findOne({ _id: "sync" as unknown as never }),
      col.countDocuments(),
    ]);
    const docs = rawDocs
      .filter((d) => (authorType === "person" || authorType === "page" || authorType === "unknown" ? authorTypeOf(d) === authorType : true))
      .filter((d) => {
        if (postType !== "personal_issue" && postType !== "news" && postType !== "listing" && postType !== "community") return true;
        return (
          resolvePostType({
            stored: d.postType,
            sentiment: typeof d.sentiment === "string" ? d.sentiment : null,
            category: typeof d.category === "string" ? d.category : "",
            text: typeof d.text === "string" ? d.text : "",
            summary: typeof d.summary === "string" ? d.summary : "",
            authorType: authorTypeOf(d),
            pending: d.pipelineStatus === "pending" || !d.sentiment,
          }) === postType
        );
      })
      .slice(0, 500);

    const pendingCount = await col.countDocuments({ pipelineStatus: "pending" });
    const counts = { total: totalAll, positive: 0, negative: 0, neutral: 0, irrelevant: 0, pending: pendingCount } as Record<string, number>;
    for (const s of sentAgg) if (typeof s._id === "string" && s._id in counts) counts[s._id] = s.n;
    const statusCounts = { open: 0, addressed: 0 };
    for (const s of statusAgg) if (s._id === "open" || s._id === "addressed") statusCounts[s._id as "open" | "addressed"] = s.n;
    const authorTypeCounts = { person: 0, page: 0, unknown: 0 };
    for (const d of authorDocs) authorTypeCounts[authorTypeOf(d)]++;
    const postTypeCounts = { personal_issue: 0, news: 0, listing: 0, community: 0 };
    for (const d of postTypeDocs) {
      const t = resolvePostType({
        stored: d.postType,
        sentiment: typeof d.sentiment === "string" ? d.sentiment : null,
        category: typeof d.category === "string" ? d.category : "",
        text: typeof d.text === "string" ? d.text : "",
        summary: typeof d.summary === "string" ? d.summary : "",
        authorType: authorTypeOf(d),
        pending: d.pipelineStatus === "pending" || !d.sentiment,
      });
      if (t) postTypeCounts[t]++;
    }

    const posts = docs.map((d) => ({
      _id: String(d._id),
      postUrl: d.postUrl,
      postId: d.postId ?? "",
      sourceType: d.sourceType,
      sourceName: d.sourceName,
      authorName: d.authorName,
      authorType: authorTypeOf(d),
      authorUrl: typeof d.authorUrl === "string" ? d.authorUrl : null,
      text: d.text ?? "",
      postedAt: d.postedAt ? new Date(d.postedAt).toISOString() : null,
      likesCount: d.likesCount ?? 0,
      commentsCount: d.commentsCount ?? 0,
      sharesCount: d.sharesCount ?? 0,
      sentiment: d.sentiment,
      summary: d.summary ?? "",
      category: d.category ?? "",
      postType: resolvePostType({
        stored: d.postType,
        sentiment: typeof d.sentiment === "string" ? d.sentiment : null,
        category: typeof d.category === "string" ? d.category : "",
        text: typeof d.text === "string" ? d.text : "",
        summary: typeof d.summary === "string" ? d.summary : "",
        authorType: authorTypeOf(d),
        pending: d.pipelineStatus === "pending" || !d.sentiment,
      }),
      status: d.status ?? "open",
      pipelineStatus: d.pipelineStatus === "pending" ? "pending" : "processed",
      emailedAt: d.emailedAt ? new Date(d.emailedAt).toISOString() : null,
    }));

    return NextResponse.json({
      posts,
      counts,
      sources: srcAgg.map((s) => ({ name: s._id.name, type: s._id.type, count: s.n })),
      statusCounts,
      authorTypeCounts,
      postTypeCounts,
      lastSyncedAt: meta?.lastSyncedAt ? new Date(meta.lastSyncedAt).toISOString() : null,
      totalAll,
    });
  } catch (err) {
    console.error("GET /api/posts failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to load posts" }, { status: 500 });
  }
}
