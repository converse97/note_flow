import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AnalyzeNoteButton } from "@/components/forms/analyze-note-button";
import { StatsForm } from "@/components/forms/stats-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import { signedMediaUrl } from "@/lib/supabase/media";
import type { AiReport, NoteMedia, NoteStats, NoteWithAccount } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/utils";

const metricKeys = [
  ["views", "浏览"],
  ["likes", "点赞"],
  ["favorites", "收藏"],
  ["comments", "评论"],
  ["shares", "分享"],
  ["followers_gained", "涨粉"],
  ["product_clicks", "商品点击"],
  ["orders", "成交"]
] as const;

export default async function NoteDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) notFound();

  const [{ data: note }, { data: media }, { data: stats }, { data: reports }] = await Promise.all([
    supabase.from("notes").select("*, creator_accounts(id,name,platform,niche)").eq("id", id).eq("user_id", session.user.id).single(),
    supabase.from("note_media").select("*").eq("note_id", id).eq("user_id", session.user.id).order("sort_order"),
    supabase.from("note_stats").select("*").eq("note_id", id).eq("user_id", session.user.id).order("record_time", { ascending: false }),
    supabase.from("ai_reports").select("*").eq("note_id", id).eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(1)
  ]);

  if (!note) notFound();

  const typedNote = note as NoteWithAccount;
  const typedStats = (stats ?? []) as NoteStats[];
  const latest = typedStats[0];
  const images = ((media ?? []) as NoteMedia[]).filter((item) => item.media_type === "image");
  const report = (reports?.[0] ?? null) as AiReport | null;
  const reportMeta = report?.raw_response as { analyzed_image_count?: unknown } | null;
  const analyzedImageCount =
    typeof reportMeta?.analyzed_image_count === "number" ? reportMeta.analyzed_image_count : 0;
  const coverUrl = await signedMediaUrl(supabase, typedNote.cover_url);
  const signedImages = await Promise.all(
    images.map(async (item) => ({ ...item, signedUrl: await signedMediaUrl(supabase, item.url) }))
  );

  return (
    <div>
      <PageHeader
        title={typedNote.title}
        description={`${typedNote.creator_accounts?.name ?? "未命名账号"} · ${formatDate(typedNote.publish_time)}`}
        action={
          <Button asChild variant="secondary">
            <Link href={`/notes/${typedNote.id}/edit`}>编辑笔记</Link>
          </Button>
        }
      />
      {query.error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-white px-3 py-2 text-sm text-destructive">
          {query.error}
        </p>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>内容信息</CardTitle>
            <CardDescription>{typedNote.note_type} · {typedNote.tags?.join(" / ") || "无标签"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {coverUrl ? (
              <Image src={coverUrl} alt={typedNote.title} width={960} height={540} className="aspect-video w-full rounded-xl object-cover" />
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-xl bg-secondary text-sm text-muted-foreground">暂无封面</div>
            )}
            {images.length ? (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {signedImages.map((item) => item.signedUrl ? (
                  <Image key={item.id} src={item.signedUrl} alt="" width={240} height={240} className="aspect-square rounded-lg object-cover" />
                ) : null)}
              </div>
            ) : null}
            <div className="whitespace-pre-wrap text-sm leading-7 text-muted-foreground">{typedNote.content || "暂无正文"}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>数据表现</CardTitle>
            <CardDescription>展示最近一次记录的数据。</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {metricKeys.map(([key, label]) => (
              <div key={key} className="rounded-lg border bg-white p-3">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-xl font-semibold">{formatNumber(latest?.[key])}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>数据记录</CardTitle>
            <CardDescription>支持发布后 2 小时、24 小时、48 小时、7 天或自定义时间点。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <StatsForm noteId={typedNote.id} />
            <div className="space-y-2">
              {typedStats.length ? typedStats.map((item) => (
                <div key={item.id} className="rounded-lg border p-3 text-sm">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium">{item.record_label}</span>
                    <span className="text-muted-foreground">{formatDate(item.record_time)}</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-muted-foreground">
                    {metricKeys.map(([key, label]) => (
                      <span key={key}>{label} {formatNumber(item[key])}</span>
                    ))}
                  </div>
                </div>
              )) : <p className="text-sm text-muted-foreground">暂无数据记录。</p>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>AI 复盘</CardTitle>
            <CardDescription>
              {analyzedImageCount > 0
                ? `已分析 ${analyzedImageCount} 张图片，并综合标题、正文和数据生成复盘。`
                : "综合评分、内容问题和下一篇建议。"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <AnalyzeNoteButton noteId={typedNote.id} />
            {report ? (
              <div className="space-y-4 text-sm">
                <div className="rounded-lg border bg-secondary/50 p-4">
                  <p className="text-xs text-muted-foreground">综合评分</p>
                  <p className="text-3xl font-semibold">{report.score ?? typedNote.ai_score ?? "-"}</p>
                </div>
                {[
                  ["封面分析", report.cover_analysis],
                  ["标题分析", report.title_analysis],
                  ["正文分析", report.content_analysis],
                  ["数据表现分析", report.data_analysis],
                  ["问题总结", report.problems],
                  ["下一篇建议", report.suggestions]
                ].map(([label, value]) => (
                  <section key={label}>
                    <h3 className="font-medium">{label}</h3>
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{value || "-"}</p>
                  </section>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">这篇笔记还没有生成 AI 复盘。</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
