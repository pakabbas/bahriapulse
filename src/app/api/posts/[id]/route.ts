import { NextRequest, NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/mongodb";

export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    const body = await req.json().catch(() => ({}));
    const status = body?.status;
    if (status !== "open" && status !== "addressed") {
      return NextResponse.json({ error: "status must be 'open' or 'addressed'" }, { status: 400 });
    }
    const db = await getDb();
    const res = await db.collection("posts").findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status, statusUpdatedAt: new Date() } },
      { returnDocument: "after" }
    );
    if (!res) return NextResponse.json({ error: "Post not found" }, { status: 404 });
    return NextResponse.json({ ok: true, _id: id, status: res.status });
  } catch (err) {
    console.error("PATCH /api/posts/[id] failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
  }
}
