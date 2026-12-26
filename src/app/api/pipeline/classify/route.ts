import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { classifyPostsStrict } from "@/lib/gemini";
import { preferAuthorType, resolveAuthorType } from "@/lib/author";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  let batchSize = Number(body?.batchSize ?? 15);
  if (!Number.isFinite(batchSize)) batchSize = 15;
  batchSize = Math.min(30, Math.max(1, Math.round(batchSize)));

  try {
    const db = await getDb();
    const col = db.collection("posts");
    const pendingFilter = { pipelineStatus: "pending" };
    const batch = await col.find(pendingFilter).sort({ scrapedAt: 1, _id: 1 }).limit(batchSize).toArray();

    if (batch.length === 0) {
      return NextResponse.json({
        ok: true,
        processedCount: 0,
        remainingPending: 0,
        breakdown: { positive: 0, negative: 0, neutral: 0, irrelevant: 0 },
      });
    }

    const cls = await classifyPostsStrict(
      batch.map((d) => ({
        sourceName: String(d.sourceName ?? ""),
        authorName: String(d.authorName ?? ""),
        text: String(d.text ?? ""),
        postUrl: String(d.postUrl ?? ""),
        authorUrl: typeof d.authorUrl === "string" ? d.authorUrl : null,
        authorType: resolveAuthorType({
          stored: d.authorType,
          authorName: String(d.authorName ?? ""),
          authorUrl: typeof d.authorUrl === "string" ? d.authorUrl : null,
          postUrl: String(d.postUrl ?? ""),
        }),
      }))
    );
    if (!cls.ok) {
      const remainingPending = await col.countDocuments(pendingFilter);
      return NextResponse.json(
        { error: "AI classification failed: " + (cls.error || "unknown"), processedCount: 0, remainingPending },
        { status: 502 }
      );
    }

    const now = new Date();
    const breakdown = { positive: 0, negative: 0, neutral: 0, irrelevant: 0 };
    const ops = batch.map((d, i) => {
      const c = cls.results[i];
      breakdown[c.sentiment]++;
      const scrapedType = resolveAuthorType({
        stored: d.authorType,
        authorName: String(d.authorName ?? ""),
        authorUrl: typeof d.authorUrl === "string" ? d.authorUrl : null,
        postUrl: String(d.postUrl ?? ""),
      });
      return {
        updateOne: {
          filter: { _id: d._id, pipelineStatus: "pending" },
          update: {
            $set: {
              sentiment: c.sentiment,
              summary: c.summary,
              category: c.category,
              authorType: preferAuthorType(scrapedType, c.authorType),
              pipelineStatus: "processed",
              processedAt: now,
            },
          },
        },
      };
    });
    const res = await col.bulkWrite(ops);
    const remainingPending = await col.countDocuments(pendingFilter);
    return NextResponse.json({
      ok: true,
      processedCount: res.modifiedCount,
      remainingPending,
      breakdown,
      model: cls.model ?? null,
    });
  } catch (err) {
    console.error("POST /api/pipeline/classify failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Classify failed" }, { status: 500 });
  }
}
