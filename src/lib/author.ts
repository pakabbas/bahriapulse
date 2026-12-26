export type AuthorType = "person" | "page" | "unknown";

type Raw = Record<string, unknown>;

const PAGE_NAME =
  /\b(official|page|news|media|tv|estate|builders?|developers?|property|properties|marketing|agency|associates|association|university|network|alert|connect|adviser|advisor|welfare)\b/i;

const PERSON_NICKNAME = /^[A-Z][a-z]+[A-Z][a-z]+\d+$/;

function asRecord(v: unknown): Raw {
  return v && typeof v === "object" ? (v as Raw) : {};
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function normalizeAuthorType(v: unknown): AuthorType | null {
  const s = String(v ?? "")
    .trim()
    .toLowerCase();
  if (!s) return null;
  if (["page", "facebook_page", "facebookpage", "business", "business_page"].includes(s)) return "page";
  if (["user", "person", "profile", "anonymous", "member"].includes(s)) return "person";
  if (s === "unknown") return "unknown";
  return null;
}

function typeFromUrl(url: string): AuthorType | null {
  const u = url.toLowerCase();
  if (!u) return null;
  if (u.includes("/pages/") || u.includes("facebook.com/pages")) return "page";
  if (u.includes("profile.php") || u.includes("/people/")) return "person";
  return null;
}

function typeFromName(name: string): AuthorType | null {
  if (!name || name === "Unknown") return null;
  if (
    PAGE_NAME.test(name) ||
    /[-–—]official\b/i.test(name) ||
    /\bbahria town\b/i.test(name) ||
    /&/.test(name) ||
    /\b(pvt|ltd|llc|inc|constructions?)\b/i.test(name) ||
    /\.com\b/i.test(name)
  )
    return "page";
  const compact = name.replace(/[^\p{L}\p{N}]+/gu, "");
  if (/^anonymous participant$/i.test(name) || PERSON_NICKNAME.test(compact)) return "person";
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && parts.length <= 5 && parts.every((p) => /^[\p{L}.'’-]+$/u.test(p))) return "person";
  return null;
}

function typeFromPostUrl(postUrl: string, authorName: string): AuthorType | null {
  try {
    const u = new URL(postUrl);
    const parts = u.pathname.split("/").filter(Boolean);
    if (parts[0] === "groups") return null;
    if (parts.includes("posts") || parts.includes("videos") || parts.includes("reel") || parts.includes("reels")) {
      const slug = parts[0] || "";
      if (!slug || slug === "permalink.php" || slug === "story.php" || slug === "watch") return null;
      const compactAuthor = authorName.toLowerCase().replace(/[^a-z0-9]/g, "");
      const compactSlug = slug.toLowerCase().replace(/[^a-z0-9]/g, "");
      if (compactSlug && compactAuthor && (compactSlug.includes(compactAuthor) || compactAuthor.includes(compactSlug))) {
        return PAGE_NAME.test(authorName) || PAGE_NAME.test(slug) ? "page" : null;
      }
      if (PAGE_NAME.test(slug) || /official/i.test(slug)) return "page";
    }
  } catch {
    return null;
  }
  return null;
}

export function detectAuthorFromScrape(it: Raw, sourceType: "group" | "search"): { authorType: AuthorType; authorUrl: string | null; authorName: string } {
  if (sourceType === "search") {
    const author = asRecord(it.author);
    const authorName = str(author.name) || "Unknown";
    const authorUrl = str(author.url) || null;
    const typed =
      normalizeAuthorType(author.type) ||
      (author.is_business_page === true ? "page" : null) ||
      typeFromUrl(authorUrl || "") ||
      (str(it.author_title) ? "page" : null) ||
      typeFromPostUrl(str(it.url), authorName) ||
      typeFromName(authorName) ||
      "unknown";
    return { authorType: typed, authorUrl, authorName };
  }

  const user = asRecord(it.user);
  const authorName = str(user.name) || "Unknown";
  const authorUrl = str(user.profileUrl) || str(user.url) || str(user.profile_url) || null;
  const typed =
    normalizeAuthorType(user.type) ||
    normalizeAuthorType(user.__typename) ||
    (user.is_business_page === true || user.isPage === true ? "page" : null) ||
    typeFromUrl(authorUrl || "") ||
    typeFromName(authorName) ||
    "unknown";
  return { authorType: typed, authorUrl, authorName };
}

export function resolveAuthorType(input: {
  stored?: unknown;
  authorName?: string | null;
  authorUrl?: string | null;
  postUrl?: string | null;
}): AuthorType {
  const stored = normalizeAuthorType(input.stored);
  if (stored === "person" || stored === "page") return stored;
  return (
    typeFromUrl(input.authorUrl || "") ||
    typeFromPostUrl(input.postUrl || "", input.authorName || "") ||
    typeFromName(input.authorName || "") ||
    "unknown"
  );
}

export function preferAuthorType(primary: AuthorType | null | undefined, fallback: AuthorType | null | undefined): AuthorType {
  if (primary === "person" || primary === "page") return primary;
  if (fallback === "person" || fallback === "page") return fallback;
  return "unknown";
}
