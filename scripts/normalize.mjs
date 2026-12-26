import fs from "fs";
const D = "/workspace/bahriapulse/data/";
const scrapedAt = new Date();
const groups = [
  ["iAyPlpo6yvH5bu9aB", "https://www.facebook.com/groups/902986880671054/"],
  ["0G33IDdJi6EGUh6tC", "https://www.facebook.com/groups/BTKHI/"],
  ["ZbsASM9UQ4poMN8cS", "https://www.facebook.com/groups/bahriatownlocalskarachi"],
];
const out = [];
for (const [ds, src] of groups) {
  for (const it of JSON.parse(fs.readFileSync(D + "ds_" + ds + ".json", "utf8"))) {
    let text = (it.text || "").trim();
    if (!text) {
      const kinds = (it.attachments || []).map(a => a.__typename).filter(Boolean);
      const unavail = (it.attachments || []).some(a => (a.title_with_entities && a.title_with_entities.text === "This content isn't available right now"));
      text = unavail ? "[Shared content unavailable]" : kinds.length ? "[" + kinds.join("/") + " post with no caption]" : "[Post with no text]";
    }
    out.push({
      postUrl: it.url, postId: String(it.legacyId || it.id || ""), sourceType: "group",
      sourceName: it.groupTitle || src, sourceUrl: src,
      authorName: (it.user && it.user.name) || "Unknown", text,
      postedAt: it.time ? new Date(it.time) : null,
      likesCount: it.likesCount ?? 0, commentsCount: it.commentsCount ?? 0, sharesCount: it.sharesCount ?? 0,
      scrapedAt,
    });
  }
}
const searches = [["search_btf.json", "bahria town fraud"], ["search_mrf.json", "malik riaz fraud"]];
for (const [f, q] of searches) {
  for (const it of JSON.parse(fs.readFileSync(D + f, "utf8"))) {
    let text = (it.message || "").trim();
    if (!text) {
      const bits = [it.author_title, it.image_alt && it.image_alt !== "No photo description available." ? "(" + it.image_alt + ")" : null].filter(Boolean);
      text = bits.length ? "[" + bits.join(" ") + "]" : "[" + (it.type || "Media") + " post with no caption]";
    }
    const url = (it.url || "").replace("www.facebook.com:443", "www.facebook.com");
    const posted = it.published_at ? new Date(it.published_at) : it.timestamp ? new Date(it.timestamp * 1000) : null;
    out.push({
      postUrl: url, postId: String(it.post_id || ""), sourceType: "search",
      sourceName: 'Search: "' + q + '"',
      sourceUrl: "https://www.facebook.com/search/posts?q=" + encodeURIComponent(q),
      authorName: (it.author && it.author.name) || "Unknown", text, postedAt: posted,
      likesCount: it.reactions_count ?? 0, commentsCount: it.comments_count ?? 0, sharesCount: it.reshare_count ?? 0,
      scrapedAt,
    });
  }
}
const seen = new Set();
const dedup = out.filter(p => p.postUrl && !seen.has(p.postUrl) && seen.add(p.postUrl));
fs.writeFileSync(D + "normalized.json", JSON.stringify(dedup, null, 1));
console.log("total", out.length, "dedup", dedup.length);
const by = {};
for (const p of dedup) by[p.sourceName] = (by[p.sourceName] || 0) + 1;
console.log(by);
