import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";
import { classifyPostsStrict } from "@/lib/gemini";
import { preferAuthorType, resolveAuthorType } from "@/lib/author";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const RECLASSIFY_MARK = "content-only-v1";
const NEGATIVE_RECHECK_MARK = "negative-recheck-v1";

function classifyInput(d: {
  authorName?: unknown;
  text?: unknown;
  authorType?: unknown;
  authorUrl?: unknown;
  postUrl?: unknown;
}) {
  return {
    authorName: String(d.authorName ?? ""),
    text: String(d.text ?? ""),
    authorType: resolveAuthorType({
      stored: d.authorType,
      authorName: String(d.authorName ?? ""),
      authorUrl: typeof d.authorUrl === "string" ? d.authorUrl : null,
      postUrl: String(d.postUrl ?? ""),
    }),
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  let batchSize = Number(body?.batchSize ?? 15);
  if (!Number.isFinite(batchSize)) batchSize = 15;
  batchSize = Math.min(30, Math.max(1, Math.round(batchSize)));
  const reclassify = body?.reclassify === true;
  const recheckNegatives = body?.recheckNegatives === true;
  const postIds = Array.isArray(body?.postIds)
    ? body.postIds.filter((id: unknown): id is string => typeof id === "string" && ObjectId.isValid(id))
    : [];

  try {
    const db = await getDb();
    const col = db.collection("posts");
    const pendingFilter = { pipelineStatus: "pending" };
    const reclassifyFilter = postIds.length
      ? { _id: { $in: postIds.map((id: string) => new ObjectId(id)) }, pipelineStatus: { $ne: "pending" } }
      : {
          sourceType: "search",
          pipelineStatus: { $ne: "pending" },
          sentiment: { $in: ["positive", "negative", "neutral", "irrelevant"] },
          classifierInput: { $ne: RECLASSIFY_MARK },
        };
    const negativeRecheckFilter = postIds.length
      ? {
          _id: { $in: postIds.map((id: string) => new ObjectId(id)) },
          pipelineStatus: { $ne: "pending" },
          sentiment: "negative",
          negativeRecheck: { $ne: NEGATIVE_RECHECK_MARK },
        }
      : {
          pipelineStatus: { $ne: "pending" },
          sentiment: "negative",
          negativeRecheck: { $ne: NEGATIVE_RECHECK_MARK },
        };
    const activeFilter = recheckNegatives ? negativeRecheckFilter : reclassify ? reclassifyFilter : pendingFilter;
    const batch = await col.find(activeFilter).sort({ scrapedAt: 1, _id: 1 }).limit(batchSize).toArray();

    if (batch.length === 0) {
      const remainingPending = await col.countDocuments(pendingFilter);
      const remainingReclassify = reclassify ? await col.countDocuments(reclassifyFilter) : 0;
      const remainingNegatives = recheckNegatives ? await col.countDocuments(negativeRecheckFilter) : 0;
      return NextResponse.json({
        ok: true,
        processedCount: 0,
        remainingPending,
        remainingReclassify,
        remainingNegatives,
        breakdown: { positive: 0, negative: 0, neutral: 0, irrelevant: 0 },
      });
    }

    const cls = await classifyPostsStrict(
      batch.map((d) =>
        classifyInput({
          authorName: d.authorName,
          text: d.text,
          authorType: d.authorType,
          authorUrl: d.authorUrl,
          postUrl: d.postUrl,
        })
      )
    );
    if (!cls.ok) {
      const remainingPending = await col.countDocuments(pendingFilter);
      return NextResponse.json(
        { error: "Could not review pending mentions", processedCount: 0, remainingPending },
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
          filter: reclassify || recheckNegatives ? { _id: d._id } : { _id: d._id, pipelineStatus: "pending" },
          update: {
            $set: {
              sentiment: c.sentiment,
              summary: c.summary,
              category: c.category,
              postType: c.postType,
              authorType: preferAuthorType(scrapedType, c.authorType),
              pipelineStatus: "processed",
              processedAt: now,
              classifierInput: RECLASSIFY_MARK,
              ...(recheckNegatives ? { negativeRecheck: NEGATIVE_RECHECK_MARK } : {}),
            },
          },
        },
      };
    });
    const res = await col.bulkWrite(ops);
    const remainingPending = await col.countDocuments(pendingFilter);
    const remainingReclassify = reclassify ? await col.countDocuments(reclassifyFilter) : 0;
    const remainingNegatives = recheckNegatives ? await col.countDocuments(negativeRecheckFilter) : 0;
    return NextResponse.json({
      ok: true,
      processedCount: res.modifiedCount,
      remainingPending,
      remainingReclassify,
      remainingNegatives,
      breakdown,
    });
  } catch (err) {
    console.error("POST /api/pipeline/classify failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not review pending mentions" }, { status: 500 });
  }
}
