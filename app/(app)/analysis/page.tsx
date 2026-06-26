import Link from "next/link";
import { redirect } from "next/navigation";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import type { NoteStats, NoteType } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

type AnalysisNote = {
  id: string;
  title: string;
  publish_time: string | null;
  note_type: NoteType;
  creator_accounts: {
    id: string;
    name: string;
    platform: string;
    niche: string;
  } | null;
};

type AnalysisStats = Pick<NoteStats, "note_id" | "record_time" | "views" | "likes" | "favorites">;
type AnalysisReport = {
  id: string;
  note_id: string;
  score: number | null;
  suggestions: string | null;
  problems: string | null;
};
type Metric = "views" | "likes" | "favorites";
type LatestStatsMap = Map<string, AnalysisStats>;

function ranking(notes: AnalysisNote[], latestStats: LatestStatsMap, key: Metric, count = 10, asc = false) {
  return [...notes]
    .sort((a, b) => {
      const diff = (latestStats.get(b.id)?.[key] ?? 0) - (latestStats.get(a.id)?.[key] ?? 0);
      return asc ? -diff : diff;
    })
    .slice(0, count);
}

function groupAverage(notes: AnalysisNote[], latestStats: LatestStatsMap, getKey: (note: AnalysisNote) => string) {
  const groups = new Map<string, { total: number; count: number }>();
  notes.forEach((note) => {
    const key = getKey(note);
    const current = groups.get(key) ?? { total: 0, count: 0 };
    current.total += latestStats.get(note.id)?.views ?? 0;
    current.count += 1;
    groups.set(key, current);
  });
  return Array.from(groups.entries()).map(([key, value]) => ({
    key,
    average: value.count ? Math.round(value.total / value.count) : 0,
    count: value.count
  }));
}

export default async function AnalysisPage() {
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) redirect("/login");

  const [{ data: notesData }, { data: statsData }, { data: reports }] = await Promise.all([
    supabase
      .from("notes")
      .select("id,title,publish_time,note_type,creator_accounts(id,name,platform,niche)")
      .eq("user_id", session.user.id)
      .order("publish_time", { ascending: false, nullsFirst: false })
      .limit(100),
    supabase
      .from("note_stats")
      .select("note_id,record_time,views,likes,favorites")
      .eq("user_id", session.user.id)
      .order("record_time", { ascending: false })
      .limit(500),
    supabase
      .from("ai_reports")
      .select("id,note_id,score,suggestions,problems")
      .eq("user_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(100)
  ]);

  const notes = (notesData ?? []) as unknown as AnalysisNote[];
  const latestStats = new Map<string, AnalysisStats>();
  ((statsData ?? []) as AnalysisStats[]).forEach((stat) => {
    if (!latestStats.has(stat.note_id)) latestStats.set(stat.note_id, stat);
  });
  const titleTypes = groupAverage(notes, latestStats, (note) => {
    if (/[？?]/.test(note.title)) return "提问型";
    if (/\d/.test(note.title)) return "数字型";
    if (note.title.includes("避坑") || note.title.includes("别买")) return "避坑型";
    return "经验型";
  });
  const publishHours = groupAverage(notes, latestStats, (note) => {
    if (!note.publish_time) return "未记录";
    const hour = new Date(note.publish_time).getHours();
    if (hour < 11) return "上午";
    if (hour < 18) return "下午";
    return "晚上";
  });
  const contentTypes = groupAverage(notes, latestStats, (note) => note.note_type);
  const recentReports: AnalysisReport[] = [];
  const seenReportNoteIds = new Set<string>();
  ((reports ?? []) as AnalysisReport[]).forEach((report) => {
    if (seenReportNoteIds.has(report.note_id) || recentReports.length >= 30) return;
    seenReportNoteIds.add(report.note_id);
    recentReports.push(report);
  });

  return (
    <div>
      <PageHeader title="AI 分析" description="V1 提供基础统计、榜单和阶段建议。" />
      {notes.length ? (
        <div className="grid gap-6 xl:grid-cols-2">
          <RankCard title="浏览最高 Top 10" notes={ranking(notes, latestStats, "views")} latestStats={latestStats} metric="views" />
          <RankCard title="点赞最高 Top 10" notes={ranking(notes, latestStats, "likes")} latestStats={latestStats} metric="likes" />
          <RankCard title="收藏最高 Top 10" notes={ranking(notes, latestStats, "favorites")} latestStats={latestStats} metric="favorites" />
          <RankCard title="表现最差 10 篇" notes={ranking(notes, latestStats, "views", 10, true)} latestStats={latestStats} metric="views" />
          <GroupCard title="标题类型表现" items={titleTypes} />
          <GroupCard title="发布时间表现" items={publishHours} />
          <GroupCard title="内容类型表现" items={contentTypes} />
          <Card>
            <CardHeader>
              <CardTitle>下阶段建议</CardTitle>
              <CardDescription>结合现有数据的轻量建议。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>优先复盘浏览高但收藏低的内容，判断是否存在标题吸引强、正文转化弱的问题。</p>
              <p>把 Top 10 中重复出现的标题结构沉淀为模板，再用 AI 对低分笔记生成改写方向。</p>
              <p>带商品笔记建议单独观察商品点击和成交，不只看点赞。</p>
            </CardContent>
          </Card>
          <Card className="xl:col-span-2">
            <CardHeader>
              <CardTitle>最近 30 篇总结</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {recentReports.length ? recentReports.map((report) => (
                <div key={report.id} className="rounded-lg border p-3 text-sm">
                  <p className="font-medium">评分 {report.score ?? "-"}</p>
                  <p className="mt-1 text-muted-foreground">{report.suggestions ?? report.problems ?? "暂无摘要"}</p>
                </div>
              )) : <p className="text-sm text-muted-foreground">暂无 AI 总结。</p>}
            </CardContent>
          </Card>
        </div>
      ) : (
        <EmptyState title="还没有可分析的数据" description="新增笔记并记录数据后，这里会出现榜单和建议。" />
      )}
    </div>
  );
}

function RankCard({
  title,
  notes,
  latestStats,
  metric
}: {
  title: string;
  notes: AnalysisNote[];
  latestStats: LatestStatsMap;
  metric: Metric;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {notes.map((note, index) => (
          <Link key={note.id} href={`/notes/${note.id}`} className="flex justify-between rounded-lg px-2 py-2 text-sm hover:bg-secondary">
            <span>{index + 1}. {note.title}</span>
            <span className="text-muted-foreground">{formatNumber(latestStats.get(note.id)?.[metric])}</span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

function GroupCard({ title, items }: { title: string; items: { key: string; average: number; count: number }[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {items.map((item) => (
          <div key={item.key} className="flex justify-between rounded-lg border p-3 text-sm">
            <span>{item.key} · {item.count} 篇</span>
            <span className="text-muted-foreground">均浏览 {formatNumber(item.average)}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
