import Link from "next/link";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import type { NoteStats, NoteWithAccount } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/utils";

function latestStats(note: NoteWithAccount) {
  return [...(note.note_stats ?? [])].sort((a, b) => +new Date(b.record_time) - +new Date(a.record_time))[0];
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) redirect("/login");

  const { data } = await supabase
    .from("notes")
    .select("*, creator_accounts(id,name,platform,niche), note_stats(*)")
    .eq("user_id", session.user.id)
    .order("publish_time", { ascending: false, nullsFirst: false });

  const notes = (data ?? []) as NoteWithAccount[];
  const stats = notes.map(latestStats).filter(Boolean) as NoteStats[];
  const totalViews = stats.reduce((sum, item) => sum + item.views, 0);
  const avgLikes = stats.length ? Math.round(stats.reduce((sum, item) => sum + item.likes, 0) / stats.length) : 0;
  const avgFavorites = stats.length ? Math.round(stats.reduce((sum, item) => sum + item.favorites, 0) / stats.length) : 0;
  const highest = [...notes].sort((a, b) => (latestStats(b)?.views ?? 0) - (latestStats(a)?.views ?? 0))[0];
  // eslint-disable-next-line react-hooks/purity -- Server-rendered dashboard needs a request-time 30 day window.
  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const recentCount = notes.filter((note) => note.publish_time && +new Date(note.publish_time) >= thirtyDaysAgo).length;
  const pendingAi = notes.filter((note) => !note.ai_score).length;

  return (
    <div>
      <PageHeader title="首页" description="快速查看账号内容表现和待处理事项。" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {[
          ["总笔记数", notes.length],
          ["总浏览量", formatNumber(totalViews)],
          ["平均点赞", formatNumber(avgLikes)],
          ["平均收藏", formatNumber(avgFavorites)],
          ["最近 30 天发布", recentCount],
          ["待 AI 分析", pendingAi]
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="pt-5">
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-2 text-3xl font-semibold">{value}</p>
            </CardContent>
          </Card>
        ))}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>最高浏览笔记</CardTitle>
            <CardDescription>用于快速定位爆款样本。</CardDescription>
          </CardHeader>
          <CardContent>
            {highest ? (
              <Link href={`/notes/${highest.id}`} className="text-sm font-medium hover:underline">
                {highest.title} · {formatNumber(latestStats(highest)?.views)} 浏览
              </Link>
            ) : (
              <p className="text-sm text-muted-foreground">暂无数据。</p>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>最近 5 篇笔记</CardTitle>
          </CardHeader>
          <CardContent>
            {notes.length ? (
              <div className="divide-y">
                {notes.slice(0, 5).map((note) => (
                  <Link key={note.id} href={`/notes/${note.id}`} className="flex items-center justify-between py-3 text-sm hover:bg-secondary/60">
                    <span className="font-medium">{note.title}</span>
                    <span className="text-muted-foreground">{formatDate(note.publish_time)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="还没有笔记" action={<Button asChild><Link href="/notes/new">新增笔记</Link></Button>} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>AI 简短提醒</CardTitle>
            <CardDescription>V1 基于现有统计给出行动提示。</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>{pendingAi > 0 ? `有 ${pendingAi} 篇笔记尚未 AI 复盘，建议优先分析最近发布和高浏览内容。` : "所有笔记都已完成 AI 复盘，保持节奏。"}</p>
            <p>{recentCount < 8 ? "最近 30 天发布频率偏低，可以规划更稳定的选题日历。" : "最近 30 天发布节奏较稳定，建议继续观察收藏和评论质量。"}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
