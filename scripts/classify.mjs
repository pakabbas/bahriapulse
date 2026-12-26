import fs from "fs";
const posts = JSON.parse(fs.readFileSync("/workspace/bahriapulse/data/normalized.json", "utf8"));
const key = process.env.GEMINI_FREE_API_KEY;
if (!key) { console.error("GEMINI_FREE_API_KEY not set"); process.exit(1); }
const model = process.argv[2] || "gemini-2.5-flash";
const prompt = `You are a social listening analyst for Bahria Town Pvt Ltd (the real-estate developer behind Bahria Town Karachi, Lahore, Islamabad/Rawalpindi). Classify Facebook posts. Posts may be in English, Urdu script, or Roman Urdu.

For each post return:
- sentiment: one of "positive", "negative", "neutral", "irrelevant", judged relative to Bahria Town Pvt Ltd / Bahria Town residents and the company's reputation.
  - negative: complaints about Bahria Town management, utilities, maintenance, security, charges, fraud/scam allegations involving Bahria Town or its projects, legal/court trouble for Bahria Town or Malik Riaz, criticism.
  - positive: praise, appreciation, good news, events promoted positively, pleasant experiences in Bahria Town.
  - neutral: resident questions, recommendations, buy/sell/rent listings, local services, general discussion about Bahria Town with no clear positive or negative tone.
  - irrelevant: not about Bahria Town at all (e.g. unrelated people named Malik Riaz, unrelated fraud news, profile picture updates, media with no content).
- summary: ONE concise English sentence summarising the post (translate Urdu/Roman Urdu).
- category: one of "Complaint / Utilities", "Complaint / Maintenance", "Complaint / Charges", "Fraud / Legal", "Security", "Praise / Appreciation", "Events / Community", "Real Estate / Buy-Sell", "Services / Recommendations", "Ad / Promotion", "General Discussion", "Ad / Irrelevant", "Irrelevant".

Return ONLY a JSON array with one object per input post, in the same order: {"i": <index>, "sentiment": ..., "summary": ..., "category": ...}.

Posts:
`;
async function classify(batch) {
  const body = {
    contents: [{ role: "user", parts: [{ text: prompt + JSON.stringify(batch.map(b => ({ i: b.i, source: b.p.sourceName, author: b.p.authorName, text: b.p.text.slice(0, 1500) }))) }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0.1 },
  };
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) {
      const d = await res.json();
      const txt = d.candidates?.[0]?.content?.parts?.map(p => p.text).join("") || "";
      return JSON.parse(txt);
    }
    console.log("gemini error", res.status, (await res.text()).slice(0, 200));
    await new Promise(r => setTimeout(r, 4000 * (attempt + 1)));
  }
  throw new Error("gemini failed");
}
const indexed = posts.map((p, i) => ({ i, p }));
const results = {};
for (let s = 0; s < indexed.length; s += 40) {
  const batch = indexed.slice(s, s + 40);
  const out = await classify(batch);
  for (const o of out) results[o.i] = o;
  console.log("batch", s, "got", out.length);
}
const valid = new Set(["positive", "negative", "neutral", "irrelevant"]);
let missing = 0;
posts.forEach((p, i) => {
  const r = results[i];
  if (!r || !valid.has(r.sentiment)) { missing++; p.sentiment = "neutral"; p.summary = p.text.slice(0, 140); p.category = "General Discussion"; return; }
  p.sentiment = r.sentiment; p.summary = String(r.summary || "").trim(); p.category = String(r.category || "General Discussion").trim();
});
fs.writeFileSync("/workspace/bahriapulse/data/classified.json", JSON.stringify(posts, null, 1));
console.log("missing", missing);
for (const p of posts) console.log(p.sentiment.padEnd(10), "|", p.category.padEnd(26), "|", p.sourceName.slice(0, 22).padEnd(22), "|", p.summary.slice(0, 110));
