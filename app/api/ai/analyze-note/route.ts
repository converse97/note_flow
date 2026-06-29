import { NextResponse } from "next/server";
import { z } from "zod";

import { buildAnalyzeNotePrompt, parseDeepSeekJson, sanitizeReportForNote } from "@/lib/ai/analyze-note";
import { analyzeNoteImages, isVisionConfigured, type VisionImage } from "@/lib/ai/vision";
import { signedMediaUrl } from "@/lib/supabase/media";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({
  noteId: z.string().uuid()
});

export const maxDuration = 120;

function apiError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status });
}

export async function POST(request: Request) {
  const key = process.env.DEEPSEEK_API_KEY;
  if (!key) return apiError(500, "CONFIGURATION_ERROR", "DeepSeek API Key 未配置");

  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return apiError(422, "VALIDATION_ERROR", "请求参数无效");

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "请先登录");

  const [{ data: note, error }, { data: media }] = await Promise.all([
    supabase
      .from("notes")
      .select("*, creator_accounts(niche,platform), note_stats(*)")
      .eq("id", parsed.data.noteId)
      .eq("user_id", user.id)
      .single(),
    supabase
      .from("note_media")
      .select("url, media_type, sort_order")
      .eq("note_id", parsed.data.noteId)
      .eq("user_id", user.id)
      .eq("media_type", "image")
      .order("sort_order")
  ]);

  if (error || !note) return apiError(404, "NOT_FOUND", "笔记不存在");

  const maxImages = Math.min(Math.max(Number(process.env.VISION_MAX_IMAGES) || 6, 1), 10);
  const storedImages = [
    ...(note.cover_url ? [{ label: "封面", url: note.cover_url }] : []),
    ...(media ?? []).map((item, index) => ({ label: `笔记图片 ${index + 1}`, url: item.url }))
  ].slice(0, maxImages);

  if (storedImages.length > 0 && !isVisionConfigured()) {
    return apiError(500, "VISION_CONFIGURATION_ERROR", "已上传图片，但图片分析服务尚未配置");
  }

  const visionImages = (
    await Promise.all(
      storedImages.map(async (image) => ({ ...image, url: await signedMediaUrl(supabase, image.url) }))
    )
  ).filter((image): image is VisionImage => Boolean(image.url));

  if (storedImages.length > 0 && visionImages.length === 0) {
    return apiError(502, "MEDIA_URL_ERROR", "图片读取失败，请重新上传后再试");
  }

  if (note.cover_url && !visionImages.some((image) => image.label === "封面")) {
    return apiError(502, "MEDIA_URL_ERROR", "封面读取失败，请重新上传后再试");
  }

  let visualAnalysis = null;
  if (visionImages.length > 0) {
    try {
      visualAnalysis = await analyzeNoteImages(visionImages);
    } catch (visionError) {
      console.error("Vision analysis failed", visionError);
      return apiError(502, "VISION_API_ERROR", "图片分析失败，请检查视觉模型配置后重试");
    }
  }

  const latest = [...(note.note_stats ?? [])].sort(
    (a, b) => +new Date(b.record_time) - +new Date(a.record_time)
  )[0];
  const baseStats = {
    views: latest?.views ?? 0,
    likes: latest?.likes ?? 0,
    favorites: latest?.favorites ?? 0,
    comments: latest?.comments ?? 0,
    shares: latest?.shares ?? 0,
    followers_gained: latest?.followers_gained ?? 0,
    ...(note.creator_accounts?.platform === "得物"
      ? {
          item_visits: latest?.item_visits ?? 0,
          item_wants: latest?.item_wants ?? 0
        }
      : {})
  };
  const prompt = buildAnalyzeNotePrompt({
    title: note.title,
    content: note.content,
    tags: note.tags ?? [],
    publishTime: note.publish_time,
    niche: note.creator_accounts?.niche ?? "其他",
    platform: note.creator_accounts?.platform ?? "其他",
    hasProduct: note.has_product,
    productName: note.product_name,
    hasCover: Boolean(note.cover_url),
    visualAnalysis,
    stats: note.has_product
      ? {
          ...baseStats,
          product_clicks: latest?.product_clicks ?? 0,
          orders: latest?.orders ?? 0
        }
      : baseStats
  });

  let deepSeekResponse: Response;
  try {
    deepSeekResponse = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: "你只输出可解析 JSON。严格遵守用户提供的是否带商品、是否上传封面等事实，不要编造。" },
          { role: "user", content: prompt }
        ],
        temperature: 0.3
      }),
      signal: AbortSignal.timeout(60_000)
    });
  } catch (deepSeekError) {
    console.error("DeepSeek request failed", deepSeekError);
    return apiError(502, "DEEPSEEK_ERROR", "DeepSeek 请求超时或网络异常");
  }

  if (!deepSeekResponse.ok) {
    return apiError(502, "DEEPSEEK_ERROR", "DeepSeek 请求失败");
  }

  const raw = await deepSeekResponse.json();
  const content = raw?.choices?.[0]?.message?.content;
  if (typeof content !== "string") return apiError(502, "DEEPSEEK_ERROR", "DeepSeek 返回格式异常");

  let report;
  try {
    report = parseDeepSeekJson(content);
  } catch {
    return apiError(502, "DEEPSEEK_ERROR", "AI 返回 JSON 无法解析");
  }
  report = sanitizeReportForNote(report, {
    hasProduct: note.has_product,
    hasCover: Boolean(note.cover_url),
    visualCoverAnalysis: visualAnalysis?.cover_analysis
  });

  const suggestions = [
    report.suggestions,
    report.next_note_ideas.length ? `下一篇选题：${report.next_note_ideas.join("；")}` : ""
  ]
    .filter(Boolean)
    .join("\n");

  const { error: deleteError } = await supabase
    .from("ai_reports")
    .delete()
    .eq("user_id", user.id)
    .eq("note_id", note.id)
    .eq("report_type", "note");

  if (deleteError) return apiError(500, "SAVE_ERROR", "AI 报告保存失败");

  const { data: saved, error: saveError } = await supabase
    .from("ai_reports")
    .insert({
      user_id: user.id,
      note_id: note.id,
      report_type: "note",
      score: report.score,
      cover_analysis: report.cover_analysis,
      title_analysis: report.title_analysis,
      content_analysis: report.content_analysis,
      data_analysis: report.data_analysis,
      problems: report.problems,
      suggestions,
      raw_response: {
        deepseek: raw,
        vision: visualAnalysis,
        analyzed_image_count: visionImages.length
      }
    })
    .select("*")
    .single();

  if (saveError) return apiError(500, "SAVE_ERROR", "AI 报告保存失败");

  await supabase.from("notes").update({ ai_score: report.score }).eq("id", note.id).eq("user_id", user.id);

  return NextResponse.json({ data: saved, meta: { analyzedImageCount: visionImages.length } });
}
