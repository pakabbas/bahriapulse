export type Sentiment = "positive" | "negative" | "neutral" | "irrelevant";
export type PipelineStatus = "pending" | "processed";
export type Status = "open" | "addressed";
export type AuthorType = "person" | "page" | "unknown";
export type PostType = "personal_issue" | "news" | "listing" | "community";

export interface PostDoc {
  _id: string;
  postUrl: string;
  postId: string;
  sourceType: "group" | "search";
  sourceName: string;
  sourceUrl?: string;
  authorName: string;
  authorType: AuthorType;
  authorUrl: string | null;
  text: string;
  postedAt: string | null;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  sentiment: Sentiment | null;
  summary: string;
  category: string;
  postType: PostType | null;
  status: Status;
  scrapedAt?: string;
  pipelineStatus: PipelineStatus;
  emailedAt: string | null;
}

export interface PostsResponse {
  posts: PostDoc[];
  counts: Record<Sentiment | "total" | "pending", number>;
  sources: { name: string; type: string; count: number }[];
  statusCounts: { open: number; addressed: number };
  authorTypeCounts: { person: number; page: number; unknown: number };
  postTypeCounts: { personal_issue: number; news: number; listing: number; community: number };
  lastSyncedAt: string | null;
  totalAll: number;
}
