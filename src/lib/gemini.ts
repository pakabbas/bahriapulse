import { normalizeAuthorType, type AuthorType } from "./author";
import { inferPostType, normalizePostType, type PostType } from "./post-type";

export type Sentiment = "positive" | "negative" | "neutral" | "irrelevant";
export interface Classification {
  sentiment: Sentiment;
  summary: string;
  category: string;
  authorType: AuthorType;
  postType: PostType;
}

const MODELS = ["gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-3-flash-preview", "gemini-2.5-flash"];

const PROMPT = `You are a social listening analyst for Bahria Town Pvt Ltd (the real-estate developer behind Bahria Town Karachi, Lahore, Islamabad/Rawalpindi). Classify Facebook posts. Posts may be in English, Urdu script, or Roman Urdu.

Judge each post only from its own caption or extracted text, plus the author name. Do not infer complaint, scam, fraud, criticism, or praise from any search query, group name, or collection source. If the text itself is only a place name or has no clear tone, do not invent a negative complaint.

For each post return:
- sentiment: one of "positive", "negative", "neutral", "irrelevant", judged relative to Bahria Town Pvt Ltd / Bahria Town residents and the company's reputation.
  - negative: complaints about Bahria Town management, utilities, maintenance, security, charges, fraud/scam allegations involving Bahria Town or its projects, legal/court trouble for Bahria Town or Malik Riaz, criticism.
  - positive: praise, appreciation, good news, events promoted positively, pleasant experiences in Bahria Town.
  - neutral: resident questions, recommendations, buy/sell/rent listings, local services, general discussion about Bahria Town with no clear positive or negative tone.
  - irrelevant: not about Bahria Town at all (unrelated people named Malik Riaz, unrelated fraud news, profile picture updates, media with no content).
- summary: ONE concise English sentence summarising the post (translate Urdu/Roman Urdu).
- category: one of "Complaint / Utilities", "Complaint / Maintenance", "Complaint / Charges", "Fraud / Legal", "Security", "Praise / Appreciation", "Events / Community", "Real Estate / Buy-Sell", "Services / Recommendations", "Ad / Promotion", "General Discussion", "Ad / Irrelevant", "Irrelevant".
- authorType: "person" if the author is an individual Facebook profile, "page" if the author is a Facebook Page, business, brand, news outlet, or official account, or "unknown" if you cannot tell. If the input already has knownAuthorType "person" or "page", repeat that value.
- postType: one of "personal_issue", "news", "listing", "community".
  - personal_issue: the poster is sharing their own problem, such as electricity, water, maintenance, charges, security, plot issues, or a bad management experience.
  - news: reporting on cases, court orders, NAB or other inquiries, Malik Riaz legal matters, or general news about Bahria Town.
  - listing: buy, sell, rent, plot files, bookings, or promotional ads.
  - community: events, praise, recommendations, questions, official notices, general discussion, or other posts that are not a personal issue, news, or listing.

Return ONLY a JSON array with one object per input post, in the same order: {"i": <index>, "sentiment": ..., "summary": ..., "category": ..., "authorType": ..., "postType": ...}.

Posts:
`;

const VALID = new Set(["positive", "negative", "neutral", "irrelevant"]);

type ClassifyInput = {
  authorName: string;
  text: string;
  authorType?: AuthorType | null;
};

function fallback(p: { text: string; authorType?: AuthorType | null }): Classification {
  const summary = p.text.replace(/\s+/g, " ").slice(0, 140);
  const category = "General Discussion";
  return {
    sentiment: "neutral",
    summary,
    category,
    authorType: "unknown",
    postType: inferPostType({ sentiment: "neutral", category, text: p.text, summary, authorType: p.authorType }),
  };
}

function encodePosts(posts: ClassifyInput[]) {
  return JSON.stringify(
    posts.map((p, i) => ({
      i,
      author: p.authorName,
      knownAuthorType: p.authorType === "person" || p.authorType === "page" ? p.authorType : null,
      text: (p.text || "").slice(0, 1500),
    }))
  );
}

function applyResult(
  current: Classification,
  o: { sentiment?: string; summary?: string; category?: string; authorType?: string; postType?: string },
  source: { text: string; authorType?: AuthorType | null }
): Classification {
  const authorType = normalizeAuthorType(o.authorType) ?? current.authorType;
  const sentiment = VALID.has(String(o.sentiment)) ? (o.sentiment as Sentiment) : current.sentiment;
  const summary = String(o.summary || "").trim() || current.summary;
  const category = String(o.category || current.category).trim() || current.category;
  const postType =
    normalizePostType(o.postType) ??
    inferPostType({ sentiment, category, text: source.text, summary, authorType: authorType ?? source.authorType });
  return { sentiment, summary, category, authorType, postType };
}

export async function classifyPosts(posts: ClassifyInput[]): Promise<Classification[]> {
  if (posts.length === 0) return [];
  const keys = [process.env.GEMINI_FREE_API_KEY, process.env.GEMINI_API_KEY].filter((k): k is string => !!k);
  const out: Classification[] = posts.map(fallback);
  if (keys.length === 0) return out;
  const input = encodePosts(posts);
  for (const key of keys) {
    for (const model of MODELS) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: PROMPT + input }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
        });
        if (!res.ok) continue;
        const d = await res.json();
        const txt: string = (d.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
        const arr = JSON.parse(txt) as { i: number; sentiment: string; summary: string; category: string; authorType?: string; postType?: string }[];
        for (const o of arr) {
          if (typeof o.i === "number" && o.i >= 0 && o.i < out.length && VALID.has(o.sentiment)) {
            out[o.i] = applyResult(out[o.i], o, posts[o.i]);
          }
        }
        return out;
      } catch {
        // try next model
      }
    }
  }
  return out;
}

export async function classifyPostsStrict(
  posts: ClassifyInput[]
): Promise<{ ok: boolean; results: Classification[]; model?: string; error?: string }> {
  if (posts.length === 0) return { ok: true, results: [] };
  const keys = [process.env.GEMINI_FREE_API_KEY, process.env.GEMINI_API_KEY].filter((k): k is string => !!k);
  if (keys.length === 0) return { ok: false, results: [], error: "No Gemini API key is configured" };
  const input = encodePosts(posts);
  let lastError = "Gemini classification failed";
  for (const key of keys) {
    for (const model of MODELS) {
      try {
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: PROMPT + input }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
          }),
        });
        if (!res.ok) {
          lastError = model + " HTTP " + res.status;
          continue;
        }
        const d = await res.json();
        const txt: string = (d.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
        const arr = JSON.parse(txt) as { i: number; sentiment: string; summary: string; category: string; authorType?: string; postType?: string }[];
        if (!Array.isArray(arr)) {
          lastError = model + " returned unexpected JSON";
          continue;
        }
        const results: Classification[] = posts.map((p) => fallback({ text: p.text || "", authorType: p.authorType }));
        let matched = 0;
        for (const o of arr) {
          if (typeof o.i === "number" && o.i >= 0 && o.i < results.length && VALID.has(o.sentiment)) {
            results[o.i] = applyResult(results[o.i], o, posts[o.i]);
            matched++;
          }
        }
        if (matched === 0) {
          lastError = model + " returned no usable classifications";
          continue;
        }
        return { ok: true, results, model };
      } catch (e) {
        lastError = e instanceof Error ? e.message : "Gemini error";
      }
    }
  }
  return { ok: false, results: [], error: lastError };
}
