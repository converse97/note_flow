import { z } from "zod";

const visionAnalysisSchema = z.object({
  cover_analysis: z.string().min(1),
  image_summary: z.string().min(1),
  visual_strengths: z.array(z.string()).default([]),
  visual_problems: z.array(z.string()).default([]),
  visual_suggestions: z.array(z.string()).default([])
});

const visionApiResponseSchema = z.object({
  choices: z
    .array(
      z.object({
        message: z.object({ content: z.string() })
      })
    )
    .min(1)
});

export type VisionAnalysis = z.infer<typeof visionAnalysisSchema>;
export type VisionImage = { label: string; url: string };
export type VisionContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string }; max_pixels: number };

export function buildVisionUserContent(images: VisionImage[]): VisionContentPart[] {
  const content: VisionContentPart[] = [
    {
      type: "text",
      text: `你是小红书视觉内容分析师。请逐张查看下面的图片，并输出严格 JSON，不要输出 Markdown。

分析重点：封面主体是否清晰、首屏吸引力、构图、光线、色彩、文字可读性、图片之间的叙事顺序，以及画面和笔记主题的一致性。只能描述图片中确实可见的内容，不要猜测商品、品牌、地点或人物身份。

JSON 格式：
{
  "cover_analysis": "对封面的具体分析；如果没有标记为封面的图片，就分析第一张图片",
  "image_summary": "整组图片展示了什么、叙事顺序如何",
  "visual_strengths": ["优点"],
  "visual_problems": ["问题"],
  "visual_suggestions": ["可执行建议"]
}`
    }
  ];

  images.forEach((image, index) => {
    content.push({ type: "text", text: `图片 ${index + 1}：${image.label}` });
    content.push({
      type: "image_url",
      image_url: { url: image.url },
      max_pixels: 2_097_152
    });
  });

  return content;
}

export function buildVisionRequestBody(images: VisionImage[], model: string) {
  return {
    model,
    messages: [{ role: "user", content: buildVisionUserContent(images) }],
    response_format: { type: "json_object" },
    enable_thinking: false,
    temperature: 0.2
  };
}

export function parseVisionModelContent(text: string): VisionAnalysis {
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  return visionAnalysisSchema.parse(JSON.parse(cleaned));
}

export function isVisionConfigured() {
  return Boolean(process.env.DASHSCOPE_API_KEY);
}

export async function analyzeNoteImages(images: VisionImage[]): Promise<VisionAnalysis> {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) throw new Error("DASHSCOPE_API_KEY is not configured");
  if (images.length === 0) throw new Error("No images were provided for vision analysis");

  const baseUrl = (process.env.DASHSCOPE_BASE_URL ?? "https://dashscope.aliyuncs.com/compatible-mode/v1").replace(
    /\/$/,
    ""
  );
  const model = process.env.DASHSCOPE_VISION_MODEL ?? "qwen3.7-plus";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(buildVisionRequestBody(images, model)),
    signal: AbortSignal.timeout(60_000)
  });

  if (!response.ok) {
    throw new Error(`Vision API request failed with status ${response.status}`);
  }

  const payload = visionApiResponseSchema.parse(await response.json());
  return parseVisionModelContent(payload.choices[0].message.content);
}
