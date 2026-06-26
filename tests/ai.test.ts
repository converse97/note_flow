import { describe, expect, it } from "vitest";

import {
  buildAnalyzeNotePrompt,
  parseDeepSeekJson,
  sanitizeReportForNote
} from "../lib/ai/analyze-note";

describe("AI note analysis helpers", () => {
  it("builds a prompt with cover and non-product constraints", () => {
    const prompt = buildAnalyzeNotePrompt({
      title: "书桌搬到窗边后，真的回不去了",
      content: "搬完之后每天都想坐在窗边看书。",
      tags: [],
      publishTime: "2026-06-20T10:00:00Z",
      niche: "家居",
      hasProduct: false,
      hasCover: true,
      productName: null,
      stats: { views: 134, likes: 10 }
    });

    expect(prompt).toContain("用户已经上传封面");
    expect(prompt).toContain("不能写“未提供封面”");
    expect(prompt).toContain("这不是带商品笔记");
    expect(prompt).toContain("严禁提到商品");
    expect(prompt).toContain("情绪共鸣");
    expect(prompt).not.toContain("商品名称：");
  });

  it("parses DeepSeek JSON wrapped in a code fence", () => {
    const report = parseDeepSeekJson(`\`\`\`json
{
  "score": 82,
  "title_analysis": "标题清晰",
  "content_analysis": "正文具体",
  "data_analysis": "收藏表现不错",
  "problems": "评论较少",
  "suggestions": "增加互动问题",
  "next_note_ideas": ["收纳前后对比"]
}
\`\`\``);

    expect(report.score).toBe(82);
    expect(report.next_note_ideas).toEqual(["收纳前后对比"]);
  });

  it("sanitizes invalid cover and product advice for non-product notes", () => {
    const report = sanitizeReportForNote(
      {
        score: 65,
        cover_analysis: "封面未提供，无法分析。",
        title_analysis: "标题有画面感。",
        content_analysis: "正文可以加入商品价值。",
        data_analysis: "商品点击为 0，转化不足。",
        problems: "缺少商品链接；标签缺失。",
        suggestions: "加入商品链接；补充窗边阅读细节；增强评论互动。",
        next_note_ideas: ["窗边书桌带货清单", "雨天窗边阅读 vlog"]
      },
      { hasProduct: false, hasCover: true }
    );

    expect(report.cover_analysis).toContain("已上传封面");
    expect(report.suggestions).not.toContain("商品");
    expect(report.suggestions).toContain("窗边阅读细节");
    expect(report.data_analysis).not.toContain("商品点击");
    expect(report.next_note_ideas).toEqual(["雨天窗边阅读 vlog"]);
  });
});
