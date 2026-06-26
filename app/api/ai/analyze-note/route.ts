import { NextResponse } from "next/server";
import { z } from "zod";

import { buildAnalyzeNotePrompt, parseDeepSeekJson, sanitizeReportForNote } from "@/lib/ai/analyze-note";
import { createClient } from "@/lib/supabase/server";

const bodySchema = z.object({
  noteId: z.string().uuid()
});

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

  const { data: note, error } = await supabase
    .from("notes")
    .select("*, creator_accounts(niche), note_stats(*)")
    .eq("id", parsed.data.noteId)
    .eq("user_id", user.id)
    .single();

  if (error || !note) return apiError(404, "NOT_FOUND", "笔记不存在");

  const latest = [...(note.note_stats ?? [])].sort(
    (a, b) => +new Date(b.record_time) - +new Date(a.record_time)
  )[0];
  const baseStats = {
    views: latest?.views ?? 0,
    likes: latest?.likes ?? 0,
    favorites: latest?.favorites ?? 0,
    comments: latest?.comments ?? 0,
    shares: latest?.shares ?? 0,
    followers_gained: latest?.followers_gained ?? 0
  };
  const prompt = buildAnalyzeNotePrompt({
    title: note.title,
    content: note.content,
    tags: note.tags ?? [],
    publishTime: note.publish_time,
    niche: note.creator_accounts?.niche ?? "其他",
    hasProduct: note.has_product,
    productName: note.product_name,
    hasCover: Boolean(note.cover_url),
    stats: note.has_product
      ? {
          ...baseStats,
          product_clicks: latest?.product_clicks ?? 0,
          orders: latest?.orders ?? 0
        }
      : baseStats
  });

  const deepSeekResponse = await fetch("https://api.deepseek.com/chat/completions", {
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
    })
  });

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
    hasCover: Boolean(note.cover_url)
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

  if (deleteError) return apiError(500, "SAVE_ERROR", "AI 鎶ュ憡淇濆瓨澶辫触");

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
      raw_response: raw
    })
    .select("*")
    .single();

  if (saveError) return apiError(500, "SAVE_ERROR", "AI 报告保存失败");

  await supabase.from("notes").update({ ai_score: report.score }).eq("id", note.id).eq("user_id", user.id);

  return NextResponse.json({ data: saved });
}
