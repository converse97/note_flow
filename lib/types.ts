export type Platform = "小红书" | "得物" | "抖音" | "其他";
export type Niche = "家居" | "穿搭" | "美妆" | "数码" | "探店" | "其他";
export type NoteType = "图文" | "视频";

export interface Profile {
  id: string;
  email: string | null;
  created_at: string;
}

export interface CreatorAccount {
  id: string;
  user_id: string;
  platform: Platform;
  name: string;
  niche: Niche;
  followers: number;
  positioning: string | null;
  notes: string | null;
  created_at: string;
}

export interface Note {
  id: string;
  user_id: string;
  account_id: string;
  title: string;
  content: string | null;
  tags: string[];
  publish_time: string | null;
  note_type: NoteType;
  has_product: boolean;
  product_name: string | null;
  cover_url: string | null;
  ai_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface NoteMedia {
  id: string;
  user_id: string;
  note_id: string;
  media_type: "cover" | "image";
  url: string;
  sort_order: number;
  created_at: string;
}

export interface NoteStats {
  id: string;
  user_id: string;
  note_id: string;
  record_label: string;
  record_time: string;
  views: number;
  likes: number;
  favorites: number;
  comments: number;
  shares: number;
  followers_gained: number;
  product_clicks: number;
  orders: number;
  item_visits: number;
  item_wants: number;
  created_at: string;
}

export interface AiReport {
  id: string;
  user_id: string;
  note_id: string;
  report_type: string;
  score: number | null;
  cover_analysis: string | null;
  title_analysis: string | null;
  content_analysis: string | null;
  data_analysis: string | null;
  problems: string | null;
  suggestions: string | null;
  raw_response: unknown;
  created_at: string;
}

export interface NoteWithAccount extends Note {
  creator_accounts: Pick<CreatorAccount, "id" | "name" | "platform" | "niche"> | null;
  note_stats?: NoteStats[];
}
