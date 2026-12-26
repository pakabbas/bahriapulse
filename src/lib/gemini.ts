export type Sentiment = "positive" | "negative" | "neutral" | "irrelevant";
export interface Classification { sentiment: Sentiment; summary: string; category: string }

const MODELS = ["gemini-3.5-flash-lite", "gemini-flash-latest", "gemini-3-flash-preview", "gemini-2.5-flash"];

const PROMPT = `You are a social listening analyst for Bahria Town Pvt Ltd (the real-estate developer behind Bahria Town Karachi, Lahore, Islamabad/Rawalpindi). Classify Facebook posts. Posts may be in English, Urdu script, or Roman Urdu.

For each post return:
- sentiment: one of "positive", "negative", "neutral", "irrelevant", judged relative to Bahria Town Pvt Ltd / Bahria Town residents and the company's reputation.
  - negative: complaints about Bahria Town management, utilities, maintenance, security, charges, fraud/scam allegations involving Bahria Town or its projects, legal/court trouble for Bahria Town or Malik Riaz, criticism.
  - positive: praise, appreciation, good news, events promoted positively, pleasant experiences in Bahria Town.
  - neutral: resident questions, recommendations, buy/sell/rent listings, local services, general discussion about Bahria Town with no clear positive or negative tone.
  - irrelevant: not about Bahria Town at all (unrelated people named Malik Riaz, unrelated fraud news, profile picture updates, media with no content).
- summary: ONE concise English sentence summarising the post (translate Urdu/Roman Urdu).
- category: one of "Complaint / Utilities", "Complaint / Maintenance", "Complaint / Charges", "Fraud / Legal", "Security", "Praise / Appreciation", "Events / Community", "Real Estate / Buy-Sell", "Services / Recommendations", "Ad / Promotion", "General Discussion", "Ad / Irrelevant", "Irrelevant".

Return ONLY a JSON array with one object per input post, in the same order: {"i": <index>, "sentiment": ..., "summary": ..., "category": ...}.

Posts:
`;

const VALID = new Set(["positive", "negative", "neutral", "irrelevant"]);

export async function classifyPosts(
  posts: { sourceName: string; authorName: string; text: string }[]
): Promise<Classification[]> {
  const fallback = (p: { text: string }): Classification => ({
    sentiment: "neutral",
    summary: p.text.replace(/\s+/g, " ").slice(0, 140),
    category: "General Discussion",
  });
  if (posts.length === 0) return [];
  // Try the free key first, then fall back to the default key.
  const keys = [process.env.GEMINI_FREE_API_KEY, process.env.GEMINI_API_KEY].filter((k): k is string => !!k);
  const out: Classification[] = posts.map(fallback);
  if (keys.length === 0) return out;
  const input = JSON.stringify(posts.map((p, i) => ({ i, source: p.sourceName, author: p.authorName, text: p.text.slice(0, 1500) })));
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
      const arr = JSON.parse(txt) as { i: number; sentiment: string; summary: string; category: string }[];
      for (const o of arr) {
        if (typeof o.i === "number" && o.i >= 0 && o.i < out.length && VALID.has(o.sentiment)) {
          out[o.i] = {
            sentiment: o.sentiment as Sentiment,
            summary: String(o.summary || "").trim() || out[o.i].summary,
            category: String(o.category || "General Discussion").trim(),
          };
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
  posts: { sourceName: string; authorName: string; text: string }[]
): Promise<{ ok: boolean; results: Classification[]; model?: string; error?: string }> {
  if (posts.length === 0) return { ok: true, results: [] };
  const keys = [process.env.GEMINI_FREE_API_KEY, process.env.GEMINI_API_KEY].filter((k): k is string => !!k);
  if (keys.length === 0) return { ok: false, results: [], error: "No Gemini API key is configured" };
  const input = JSON.stringify(posts.map((p, i) => ({ i, source: p.sourceName, author: p.authorName, text: (p.text || "").slice(0, 1500) })));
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
        const arr = JSON.parse(txt) as { i: number; sentiment: string; summary: string; category: string }[];
        if (!Array.isArray(arr)) {
          lastError = model + " returned unexpected JSON";
          continue;
        }
        const results: Classification[] = posts.map((p) => ({
          sentiment: "neutral",
          summary: (p.text || "").replace(/\s+/g, " ").slice(0, 140),
          category: "General Discussion",
        }));
        let matched = 0;
        for (const o of arr) {
          if (typeof o.i === "number" && o.i >= 0 && o.i < results.length && VALID.has(o.sentiment)) {
            results[o.i] = {
              sentiment: o.sentiment as Sentiment,
              summary: String(o.summary || "").trim() || results[o.i].summary,
              category: String(o.category || "General Discussion").trim(),
            };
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
