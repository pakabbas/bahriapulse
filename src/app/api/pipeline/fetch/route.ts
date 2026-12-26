import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { PIPELINE_SOURCES } from "@/lib/sources";
import { scrapeSource } from "@/lib/apify";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(req: NextRequest) {
  if (!process.env.APIFY_API_TOKEN) {
    return NextResponse.json({ error: "APIFY_API_TOKEN is not set" }, { status: 500 });
  }
  const body = await req.json().catch(() => ({}));
  const sourceIndex = Number(body?.sourceIndex);
  let limit = Number(body?.limit ?? 10);
  if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= PIPELINE_SOURCES.length) {
    return NextResponse.json({ error: "sourceIndex must be 0.." + (PIPELINE_SOURCES.length - 1) }, { status: 400 });
  }
  if (!Number.isFinite(limit)) limit = 10;
  limit = Math.min(50, Math.max(1, Math.round(limit)));
  const source = PIPELINE_SOURCES[sourceIndex];
  const started = Date.now();
  try {
    const { status, posts } = await scrapeSource(source, limit);
    if (status !== "SUCCEEDED" && posts.length === 0) {
      return NextResponse.json(
        { error: "Apify run for " + source.name + " ended with status " + status, sourceIndex, sourceName: source.name, status },
        { status: 502 }
      );
    }

    const seen = new Set<string>();
    const unique = posts.filter((p) => !seen.has(p.postUrl) && seen.add(p.postUrl));
    const batchDupes = posts.length - unique.length;

    const db = await getDb();
    const col = db.collection("posts");
    const existing = new Set(
      (
        await col
          .find({ postUrl: { $in: unique.map((p) => p.postUrl) } }, { projection: { postUrl: 1 } })
          .toArray()
      ).map((d) => d.postUrl as string)
    );
    const fresh = unique.filter((p) => !existing.has(p.postUrl));

    let inserted = 0;
    if (fresh.length) {
      const res = await col.bulkWrite(
        fresh.map((p) => ({
          updateOne: {
            filter: { postUrl: p.postUrl },
            update: {
              $setOnInsert: {
                ...p,
                sentiment: null,
                summary: null,
                category: null,
                status: "open",
                pipelineStatus: "pending",
                emailedAt: null,
                firstSeenAt: new Date(),
              },
            },
            upsert: true,
          },
        })),
        { ordered: false }
      );
      inserted = res.upsertedCount;
    }

    const duplicatesSkipped = existing.size + batchDupes + (fresh.length - inserted);
    await db.collection("meta").updateOne(
      { _id: "pipeline" as unknown as never },
      { $set: { lastFetchAt: new Date(), lastFetchSource: source.name, lastFetchNew: inserted } },
      { upsert: true }
    );

    return NextResponse.json({
      ok: true,
      sourceIndex,
      sourceName: source.name,
      sourceType: source.type,
      runStatus: status,
      fetched: posts.length,
      newPending: inserted,
      duplicatesSkipped,
      tookMs: Date.now() - started,
    });
  } catch (err) {
    console.error("POST /api/pipeline/fetch failed", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Fetch failed", sourceIndex, sourceName: source.name },
      { status: 500 }
    );
  }
}
