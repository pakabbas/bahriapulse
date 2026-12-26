import { NextResponse } from "next/server";
import { getDb } from "@/lib/mongodb";
import { PIPELINE_SOURCES } from "@/lib/sources";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const col = db.collection("posts");
    const processedOrLegacy = {
      $or: [{ pipelineStatus: "processed" }, { pipelineStatus: { $exists: false }, sentiment: { $nin: [null, ""] } }],
    };
    const unsent = { $or: [{ emailedAt: null }, { emailedAt: { $exists: false } }] };

    const [total, pending, processed, negativeUnsent, negativeSent] = await Promise.all([
      col.countDocuments(),
      col.countDocuments({ pipelineStatus: "pending" }),
      col.countDocuments(processedOrLegacy),
      col.countDocuments({ sentiment: "negative", $and: [processedOrLegacy, unsent] }),
      col.countDocuments({ sentiment: "negative", emailedAt: { $ne: null, $exists: true } }),
    ]);

    const emailAvailable = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

    return NextResponse.json({
      total,
      pending,
      processed,
      negativeUnsent,
      negativeSent,
      sources: PIPELINE_SOURCES.map((s) => ({ index: s.index, type: s.type, name: s.name })),
      emailAvailable,
    });
  } catch (err) {
    console.error("GET /api/pipeline/status failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to load pipeline status" }, { status: 500 });
  }
}
