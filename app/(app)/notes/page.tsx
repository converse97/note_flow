import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Edit, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { deleteNoteAction } from "@/lib/actions/notes";
import { createClient } from "@/lib/supabase/server";
import { signedMediaUrl } from "@/lib/supabase/media";
import type { CreatorAccount, NoteStats, NoteWithAccount } from "@/lib/types";
import { formatDate, formatNumber } from "@/lib/utils";

function latestStats(stats?: NoteStats[]) {
  return [...(stats ?? [])].sort((a, b) => +new Date(b.record_time) - +new Date(a.record_time))[0];
}

export default async function NotesPage({
  searchParams
}: {
  searchParams: Promise<{
    account?: string;
    platform?: string;
    from?: string;
    to?: string;
    sort?: string;
    error?: string;
  }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) redirect("/login");

  const { data: accounts } = await supabase
    .from("creator_accounts")
    .select("*")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false });

  let query = supabase
    .from("notes")
    .select("*, creator_accounts(id,name,platform,niche), note_stats(*)")
    .eq("user_id", session.user.id);

  if (params.account) query = query.eq("account_id", params.account);
  if (params.from) query = query.gte("publish_time", new Date(params.from).toISOString());
  if (params.to) query = query.lte("publish_time", new Date(params.to).toISOString());
  query = query.order("publish_time", { ascending: false, nullsFirst: false });

  const { data, error } = await query;
  let notes = (data ?? []) as NoteWithAccount[];
  if (params.platform) {
    notes = notes.filter((note) => note.creator_accounts?.platform === params.platform);
  }
  if (params.sort === "views") {
    notes = notes.sort((a, b) => (latestStats(b.note_stats)?.views ?? 0) - (latestStats(a.note_stats)?.views ?? 0));
  }
  if (params.sort === "likes") {
    notes = notes.sort((a, b) => (latestStats(b.note_stats)?.likes ?? 0) - (latestStats(a.note_stats)?.likes ?? 0));
  }
  const coverUrls = new Map(
    await Promise.all(notes.map(async (note) => [note.id, await signedMediaUrl(supabase, note.cover_url)] as const))
  );

  return (
    <div>
      <PageHeader
        title="笔记管理"
        description="查看、筛选、排序和维护所有内容笔记。"
        action={
          <Button asChild>
            <Link href="/notes/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              新增笔记
            </Link>
          </Button>
        }
      />
      {params.error || error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-white px-3 py-2 text-sm text-destructive">
          {params.error ?? error?.message}
        </p>
      ) : null}
      <form className="mb-4 grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-5">
        <select name="account" defaultValue={params.account ?? ""} className="h-10 rounded-lg border bg-white px-3 text-sm">
          <option value="">全部账号</option>
          {(accounts as CreatorAccount[] | null)?.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </select>
        <select name="platform" defaultValue={params.platform ?? ""} className="h-10 rounded-lg border bg-white px-3 text-sm">
          <option value="">全部平台</option>
          <option value="小红书">小红书</option>
          <option value="得物">得物</option>
          <option value="抖音">抖音</option>
          <option value="其他">其他</option>
        </select>
        <input name="from" type="date" defaultValue={params.from ?? ""} className="h-10 rounded-lg border bg-white px-3 text-sm" />
        <input name="to" type="date" defaultValue={params.to ?? ""} className="h-10 rounded-lg border bg-white px-3 text-sm" />
        <select name="sort" defaultValue={params.sort ?? ""} className="h-10 rounded-lg border bg-white px-3 text-sm">
          <option value="">默认排序</option>
          <option value="views">浏览量排序</option>
          <option value="likes">点赞排序</option>
        </select>
        <Button type="submit" variant="secondary" className="sm:col-span-5">
          应用筛选
        </Button>
      </form>
      {notes.length ? (
        <div className="overflow-hidden rounded-xl border bg-white shadow-soft">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead className="border-b bg-secondary/60 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">封面</th>
                  <th className="px-4 py-3">标题</th>
                  <th className="px-4 py-3">所属账号</th>
                  <th className="px-4 py-3">发布时间</th>
                  <th className="px-4 py-3">浏览</th>
                  <th className="px-4 py-3">点赞</th>
                  <th className="px-4 py-3">收藏</th>
                  <th className="px-4 py-3">评论</th>
                  <th className="px-4 py-3">AI评分</th>
                  <th className="px-4 py-3">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {notes.map((note) => {
                  const stat = latestStats(note.note_stats);
                  return (
                    <tr key={note.id}>
                      <td className="px-4 py-3">
                        {coverUrls.get(note.id) ? (
                          <Image src={coverUrls.get(note.id)!} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />
                        ) : (
                          <div className="h-12 w-12 rounded-lg bg-secondary" />
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-3 font-medium">
                        <Link href={`/notes/${note.id}`} className="hover:underline">
                          {note.title}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{note.creator_accounts?.name ?? "-"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(note.publish_time)}</td>
                      <td className="px-4 py-3">{formatNumber(stat?.views)}</td>
                      <td className="px-4 py-3">{formatNumber(stat?.likes)}</td>
                      <td className="px-4 py-3">{formatNumber(stat?.favorites)}</td>
                      <td className="px-4 py-3">{formatNumber(stat?.comments)}</td>
                      <td className="px-4 py-3">{note.ai_score ?? "-"}</td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button asChild variant="ghost" size="icon" aria-label="编辑笔记">
                            <Link href={`/notes/${note.id}/edit`}>
                              <Edit className="h-4 w-4" aria-hidden="true" />
                            </Link>
                          </Button>
                          <form action={deleteNoteAction}>
                            <input type="hidden" name="id" value={note.id} />
                            <Button type="submit" variant="ghost" size="icon" aria-label="删除笔记">
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="还没有笔记"
          description="新增第一篇笔记，或从导入中心批量导入历史数据。"
          action={
            <Button asChild>
              <Link href="/notes/new">新增笔记</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
