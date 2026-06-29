import { describe, expect, it } from "vitest";

import {
  buildVisionUserContent,
  parseVisionModelContent
} from "../lib/ai/vision";

describe("vision analysis helpers", () => {
  it("builds a multimodal message with labels and every selected image", () => {
    const content = buildVisionUserContent([
      { label: "封面", url: "https://example.com/cover.jpg" },
      { label: "笔记图片 1", url: "https://example.com/image-1.jpg" }
    ]);

    expect(content[0]).toMatchObject({ type: "text" });
    expect(content).toContainEqual({ type: "text", text: "图片 1：封面" });
    expect(content).toContainEqual({
      type: "image_url",
      image_url: { url: "https://example.com/cover.jpg" }
    });
    expect(content).toContainEqual({ type: "text", text: "图片 2：笔记图片 1" });
    expect(content).toContainEqual({
      type: "image_url",
      image_url: { url: "https://example.com/image-1.jpg" }
    });
  });

  it("parses validated visual observations from fenced JSON", () => {
    const result = parseVisionModelContent(`\`\`\`json
{
  "cover_analysis": "主体清晰，窗边自然光营造出安静氛围。",
  "image_summary": "三张图片共同展示窗边书桌的整体和细节。",
  "visual_strengths": ["色调统一", "场景真实"],
  "visual_problems": ["局部图片主体偏小"],
  "visual_suggestions": ["适当裁切以突出书桌"]
}
\`\`\``);

    expect(result.cover_analysis).toContain("主体清晰");
    expect(result.visual_strengths).toEqual(["色调统一", "场景真实"]);
  });
});
