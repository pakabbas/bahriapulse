import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { getDb } from "@/lib/mongodb";
import { POST_TYPE_LABEL, resolvePostType } from "@/lib/post-type";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtPKT(d: Date | string | null | undefined) {
  if (!d) return "—";
  const dt = new Date(d);
  if (isNaN(dt.getTime())) return "—";
  return (
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(dt) + " PKT"
  );
}

function parseRecipients(raw: string): string[] {
  return raw
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  if (!smtpUser || !smtpPass) {
    return NextResponse.json({ error: "Email alerts are not available right now" }, { status: 500 });
  }

  const body = await req.json().catch(() => ({}));
  const toRaw = typeof body?.to === "string" ? body.to : "";
  const includeAlreadySent = body?.includeAlreadySent === true;
  const recipients = parseRecipients(toRaw);
  if (recipients.length === 0) return NextResponse.json({ error: "Enter at least one recipient email" }, { status: 400 });
  const bad = recipients.filter((e) => !EMAIL_RE.test(e));
  if (bad.length) return NextResponse.json({ error: "Invalid email: " + bad.join(", ") }, { status: 400 });

  try {
    const db = await getDb();
    const col = db.collection("posts");
    const filter: Record<string, unknown> = {
      sentiment: "negative",
      $and: [
        { $or: [{ pipelineStatus: "processed" }, { pipelineStatus: { $exists: false } }] },
      ],
    };
    if (!includeAlreadySent) {
      (filter.$and as unknown[]).push({ $or: [{ emailedAt: null }, { emailedAt: { $exists: false } }] });
    }

    const posts = await col.find(filter).sort({ postedAt: -1 }).limit(200).toArray();
    if (posts.length === 0) {
      return NextResponse.json({ ok: true, sentCount: 0, to: recipients, message: "No complaints ready to email." });
    }

    const subject = `BahriaPulse: ${posts.length} negative post${posts.length === 1 ? "" : "s"} about Bahria Town`;

    const textLines = [
      `BahriaPulse negative post alert`,
      `${posts.length} negative post${posts.length === 1 ? "" : "s"}`,
      "",
    ];
    const cards: string[] = [];
    posts.forEach((p, i) => {
      const excerpt = String(p.text ?? "").replace(/\s+/g, " ").trim().slice(0, 400);
      const source = String(p.sourceName ?? "");
      const author = String(p.authorName ?? "Unknown");
      const when = fmtPKT(p.postedAt);
      const category = String(p.category ?? "");
      const summary = String(p.summary ?? "");
      const postType = resolvePostType({
        stored: p.postType,
        sentiment: typeof p.sentiment === "string" ? p.sentiment : null,
        category,
        text: String(p.text ?? ""),
        summary,
        authorType: typeof p.authorType === "string" ? p.authorType : null,
        pending: p.pipelineStatus === "pending" || !p.sentiment,
      });
      const postTypeLabel = postType ? POST_TYPE_LABEL[postType] : "";
      const url = String(p.postUrl ?? "");
      textLines.push(
        `${i + 1}. ${source}`,
        `   Author: ${author}`,
        `   Date: ${when}`,
        `   Category: ${category || "—"}`,
        `   Post type: ${postTypeLabel || "—"}`,
        `   Summary: ${summary || "—"}`,
        `   Post: ${excerpt || "—"}`,
        `   Open: ${url}`,
        ""
      );
      cards.push(`
        <div style="border:1px solid #fecaca;border-radius:12px;padding:16px;margin:0 0 14px;background:#fff;">
          <div style="font-size:12px;color:#64748b;margin-bottom:6px;">${escapeHtml(source)} · ${escapeHtml(when)}</div>
          <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:6px;">${escapeHtml(summary || "(no summary)")}</div>
          <div style="font-size:13px;color:#334155;margin-bottom:8px;">By <strong>${escapeHtml(author)}</strong>${category ? " · " + escapeHtml(category) : ""}${postTypeLabel ? " · " + escapeHtml(postTypeLabel) : ""}</div>
          <div style="font-size:13px;color:#475569;white-space:pre-line;margin-bottom:12px;">${escapeHtml(excerpt || "(no text)")}</div>
          <a href="${escapeHtml(url)}" style="display:inline-block;background:#dc2626;color:#ffffff;text-decoration:none;font-size:13px;font-weight:600;padding:8px 12px;border-radius:8px;">Open Post on Facebook</a>
        </div>`);
    });

    const html = `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;">
      <div style="max-width:680px;margin:0 auto;padding:24px;">
        <div style="background:#0f172a;color:#fff;border-radius:12px;padding:18px 20px;margin-bottom:16px;">
          <div style="font-size:20px;font-weight:700;">BahriaPulse</div>
          <div style="font-size:13px;opacity:.85;margin-top:4px;">${posts.length} negative post${posts.length === 1 ? "" : "s"} for the social media team</div>
        </div>
        ${cards.join("")}
        <div style="font-size:12px;color:#94a3b8;margin-top:8px;">Sent from BahriaPulse · bahriapulse.vercel.app/pipeline</div>
      </div>
    </body></html>`;

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass },
    });

    await transporter.sendMail({
      from: `"BahriaPulse" <${smtpUser}>`,
      to: recipients.join(", "),
      subject,
      text: textLines.join("\n"),
      html,
    });

    const emailedAt = new Date();
    await col.updateMany(
      { _id: { $in: posts.map((p) => p._id) } },
      { $set: { emailedAt } }
    );

    return NextResponse.json({
      ok: true,
      sentCount: posts.length,
      to: recipients,
    });
  } catch (err) {
    console.error("POST /api/pipeline/email failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not send the alert email" }, { status: 500 });
  }
}
