import { describe, expect, it } from "vitest";

import { importRowSchema } from "../lib/import/parse";
import { statsFieldsForPlatform } from "../lib/note-stats";

describe("platform note stats", () => {
  it("adds item visits and wants for Dewu accounts", () => {
    const fields = statsFieldsForPlatform("得物");

    expect(fields).toContainEqual(["item_visits", "好物访问"]);
    expect(fields).toContainEqual(["item_wants", "好物想要"]);
  });

  it("does not show Dewu-only metrics for other platforms", () => {
    const fields = statsFieldsForPlatform("小红书");

    expect(fields.some(([name]) => name === "item_visits")).toBe(false);
    expect(fields.some(([name]) => name === "item_wants")).toBe(false);
  });

  it("parses imported Dewu commerce metrics and defaults missing values to zero", () => {
    const withMetrics = importRowSchema.parse({
      account_name: "得物账号",
      platform: "得物",
      title: "球鞋上脚",
      item_visits: "128",
      item_wants: "16"
    });
    const withoutMetrics = importRowSchema.parse({
      account_name: "普通账号",
      title: "日常记录"
    });

    expect(withMetrics.item_visits).toBe(128);
    expect(withMetrics.item_wants).toBe(16);
    expect(withoutMetrics.item_visits).toBe(0);
    expect(withoutMetrics.item_wants).toBe(0);
  });
});
