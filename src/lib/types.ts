export type Sentiment = "positive" | "negative" | "neutral" | "irrelevant";
export type Status = "open" | "addressed";

export interface PostDoc {
  _id: string;
  postUrl: string;
  postId: string;
  sourceType: "group" | "search";
  sourceName: string;
  sourceUrl: string;
  authorName: string;
  text: string;
  postedAt: string | null;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  sentiment: Sentiment;
  summary: string;
  category: string;
  status: Status;
  scrapedAt: string;
}

export interface PostsResponse {
  posts: PostDoc[];
  counts: Record<Sentiment | "total", number>;
  sources: { name: string; type: string; count: number }[];
  statusCounts: { open: number; addressed: number };
  lastSyncedAt: string | null;
  totalAll: number;
}
