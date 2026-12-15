export const SOURCES = ["radar", "tool", "benefit"] as const;
export type Source = typeof SOURCES[number];
export const APP_TOPICS = [...SOURCES, "deadline"] as const;
export type Topic = typeof APP_TOPICS[number];

export type Candidate = {
  source: Source;
  itemId: string;
  title: string;
  href: string;
  reason: string;
  score: number;
  checkRequirements: boolean;
  canNotify: boolean;
  /** Epoch milliseconds. Zero denotes an unknown publication date. */
  publishedAt: number;
  deadline?: number;
  hasDeadlineTime?: boolean;
  verifiedAt?: number;
};

export type InboxItem = Pick<Candidate, "source" | "title" | "reason" | "href" | "checkRequirements" | "deadline" | "hasDeadlineTime"> & {
  id: string;
  urgent: boolean;
  createdAt: number;
  read: boolean;
};

export const NOTIFICATIONS = "/membros/notificacoes";
export const NOTIFICATION_SETTINGS = NOTIFICATIONS + "/preferencias";

// Next can set global headers before the route handler sends its response.
// Use the same policy in both places so the token stays out of referrers.
export const UNSUBSCRIBE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": "default-src 'none'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
} as const;

export type NotificationSettings = {
  app: Topic[];
  email: Topic[];
  revision: string;
};
