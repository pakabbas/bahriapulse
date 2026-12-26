import { detectAuthorFromScrape, type AuthorType } from "./author";

type Raw = Record<string, unknown>;

export interface NormPost {
  postUrl: string;
  postId: string;
  sourceType: "group" | "search";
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

const TERMINAL = ["SUCCEEDED", "FAILED", "ABORTED", "TIMED-OUT"];

async function runActor(actor: string, input: unknown, chargeCap: string, timeoutMs: number): Promise<{ status: string; items: Raw[] }> {
  const started = await apify(`/acts/${actor}/runs?maxTotalChargeUsd=${chargeCap}`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  const runId = started.data.id as string;
  const datasetId = started.data.defaultDatasetId as string;
  let status = started.data.status as string;
  const deadline = Date.now() + timeoutMs;
  while (!TERMINAL.includes(status) && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 2500));
    const d = await apify("/actor-runs/" + runId);
    status = d.data.status;
  }
  if (!TERMINAL.includes(status)) {
    try {
      await apify("/actor-runs/" + runId + "/abort", { method: "POST" });
    } catch {
      // best effort
    }
    status = "TIMED-OUT";
  }
  let items: Raw[] = [];
  try {
    items = (await apify("/datasets/" + datasetId + "/items?clean=1")) as Raw[];
  } catch {
    items = [];
  }
  return { status, items: Array.isArray(items) ? items : [] };
}

function cleanUrl(url: string) {
  return url.replace("www.facebook.com:443", "www.facebook.com").trim();
}

function normalizeGroup(it: Raw, sourceName: string, sourceUrl: string, scrapedAt: Date): NormPost | null {
  const rawUrl = typeof it.url === "string" ? it.url : null;
  if (!rawUrl) return null;
  let text = typeof it.text === "string" ? it.text.trim() : "";
  if (!text) {
    const atts = Array.isArray(it.attachments) ? (it.attachments as Raw[]) : [];
    const kinds = atts.map((a) => a.__typename).filter(Boolean);
    text = kinds.length ? "[" + kinds.join("/") + " post with no caption]" : "[Post with no text]";
  }
  const author = detectAuthorFromScrape(it, "group");
  return {
    postUrl: cleanUrl(rawUrl),
    postId: String(it.legacyId ?? it.id ?? ""),
    sourceType: "group",
    sourceName: typeof it.groupTitle === "string" && it.groupTitle ? it.groupTitle : sourceName,
    sourceUrl,
    authorName: author.authorName,
    authorType: author.authorType,
    authorUrl: author.authorUrl,
    text,
    postedAt: typeof it.time === "string" ? new Date(it.time) : null,
    likesCount: Number(it.likesCount ?? 0) || 0,
    commentsCount: Number(it.commentsCount ?? 0) || 0,
    sharesCount: Number(it.sharesCount ?? 0) || 0,
    scrapedAt,
  };
}

function normalizeSearch(it: Raw, sourceName: string, sourceUrl: string, scrapedAt: Date): NormPost | null {
  const rawUrl = typeof it.url === "string" ? it.url : null;
  if (!rawUrl) return null;
  let text = typeof it.message === "string" ? it.message.trim() : "";
  if (!text) {
    const alt = typeof it.image_alt === "string" && it.image_alt !== "No photo description available." ? it.image_alt : "";
    const bits = [typeof it.author_title === "string" ? it.author_title : "", alt ? "(" + alt + ")" : ""].filter(Boolean);
    text = bits.length ? "[" + bits.join(" ") + "]" : "[" + (typeof it.type === "string" ? it.type : "Media") + " post with no caption]";
  }
  const author = detectAuthorFromScrape(it, "search");
  const postedAt =
    typeof it.published_at === "string"
      ? new Date(it.published_at)
      : typeof it.timestamp === "number"
        ? new Date(it.timestamp * 1000)
        : null;
  return {
    postUrl: cleanUrl(rawUrl),
    postId: String(it.post_id ?? ""),
    sourceType: "search",
    sourceName,
    sourceUrl,
    authorName: author.authorName,
    authorType: author.authorType,
    authorUrl: author.authorUrl,
    text,
    postedAt: postedAt && !isNaN(postedAt.getTime()) ? postedAt : null,
    likesCount: Number(it.reactions_count ?? 0) || 0,
    commentsCount: Number(it.comments_count ?? 0) || 0,
    sharesCount: Number(it.reshare_count ?? 0) || 0,
    scrapedAt,
  };
}

export async function scrapeSource(
  source: { type: "group" | "search"; name: string; url: string },
  limit: number
): Promise<{ status: string; posts: NormPost[] }> {
  const scrapedAt = new Date();
  if (source.type === "group") {
    const { status, items } = await runActor(
      "apify~facebook-groups-scraper",
      { startUrls: [{ url: source.url }], resultsLimit: limit, viewOption: "CHRONOLOGICAL" },
      "0.08",
      220_000
    );
    const posts = items
      .map((it) => normalizeGroup(it, source.name, source.url, scrapedAt))
      .filter((p): p is NormPost => !!p)
      .slice(0, limit);
    return { status, posts };
  }
  const { status, items } = await runActor(
    "topapi~facebook-search-posts-scraper",
    { searchQueries: [source.url], sortBy: "recent", maxPostsPerQuery: limit, maxItems: limit },
    "0.20",
    220_000
  );
  const posts = items
    .map((it) => normalizeSearch(it, source.name, source.url, scrapedAt))
    .filter((p): p is NormPost => !!p)
    .slice(0, limit);
  return { status, posts };
}
