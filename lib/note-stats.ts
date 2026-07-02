import type { Platform } from "@/lib/types";

export const baseStatsFields = [
  ["views", "浏览"],
  ["likes", "点赞"],
  ["favorites", "收藏"],
  ["comments", "评论"],
  ["shares", "分享"],
  ["followers_gained", "涨粉"],
  ["product_clicks", "商品点击"],
  ["orders", "成交"]
] as const;

export const dewuStatsFields = [
  ["item_visits", "好物访问"],
  ["item_wants", "好物想要"]
] as const;

export function statsFieldsForPlatform(platform: Platform) {
  return platform === "得物" ? [...baseStatsFields, ...dewuStatsFields] : [...baseStatsFields];
}
