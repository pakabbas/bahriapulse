import type { PostType } from "./types";

export type { PostType };

export const POST_TYPES: PostType[] = ["personal_issue", "news", "listing", "community"];

export const POST_TYPE_LABEL: Record<PostType, string> = {
  personal_issue: "Personal issue",
  news: "News",
  listing: "Listing",
  community: "Community",
};

const NEWS_RE =
  /\b(nab|fia|jit|supreme court|high court|accountability court|civil court|court|hearing|inquiry|enquiry|fir|arrest|accused|lawsuit|litigation|trademark|malik riaz|assets? auction|cda ordered|ordered bahria)\b/i;
const PERSONAL_RE =
  /\b(my|mera|meri|hamara|hum|our|plot|electric|bijli|pani|water|sewage|gutter|maintenance|bill|charges|security|street light|load.?shed|precinct|resident|complain)\b/i;
const LISTING_RE =
  /\b(for sale|for rent|buy|sell|available|plot file|booking|installment|sq\.?\s?yards?|marla|kanal|contact (us|me)|whats?app|deal)\b/i;

export function normalizePostType(value: unknown): PostType | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase().replace(/[\s/-]+/g, "_");
  if (v === "personal_issue" || v === "personal" || v === "personal_issues" || v === "personal_complaint") return "personal_issue";
  if (v === "news" || v === "news_legal" || v === "legal") return "news";
  if (v === "listing" || v === "marketplace" || v === "ad") return "listing";
  if (v === "community" || v === "discussion") return "community";
  return null;
}

export function inferPostType(input: {
  sentiment?: string | null;
  category?: string | null;
  text?: string | null;
  summary?: string | null;
  authorType?: string | null;
}): PostType {
  const category = String(input.category ?? "");
  const blob = [input.text, input.summary, category].filter(Boolean).join(" ");
  const newsHit = NEWS_RE.test(blob);
  const personalHit = PERSONAL_RE.test(blob);
  const listingHit = LISTING_RE.test(blob);

  if (category.startsWith("Complaint /") || category === "Security") {
    if (newsHit && !personalHit) return "news";
    return "personal_issue";
  }
  if (category === "Fraud / Legal") {
    if (personalHit && !newsHit && input.sentiment === "negative") return "personal_issue";
    return "news";
  }
  if (category === "Real Estate / Buy-Sell" || category === "Ad / Promotion" || category === "Ad / Irrelevant") {
    return "listing";
  }
  if (newsHit) return "news";
  if (personalHit && input.sentiment === "negative") return "personal_issue";
  if (listingHit) return "listing";
  return "community";
}

export function resolvePostType(input: {
  stored?: unknown;
  sentiment?: string | null;
  category?: string | null;
  text?: string | null;
  summary?: string | null;
  authorType?: string | null;
  pending?: boolean;
}): PostType | null {
  if (input.pending || !input.sentiment) return null;
  return normalizePostType(input.stored) ?? inferPostType(input);
}
