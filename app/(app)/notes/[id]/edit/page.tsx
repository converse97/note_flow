import { notFound } from "next/navigation";

import { NoteForm } from "@/components/forms/note-form";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { signedMediaUrl } from "@/lib/supabase/media";
import { createClient } from "@/lib/supabase/server";
import type { CreatorAccount, Note, NoteMedia } from "@/lib/types";

export default async function EditNotePage({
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

  const [{ data: note }, { data: accounts }, { data: media }] = await Promise.all([
    supabase.from("notes").select("*").eq("id", id).eq("user_id", session.user.id).single(),
    supabase.from("creator_accounts").select("*").eq("user_id", session.user.id),
    supabase
      .from("note_media")
      .select("*")
      .eq("note_id", id)
      .eq("user_id", session.user.id)
      .eq("media_type", "image")
      .order("sort_order", { ascending: true })
  ]);

  if (!note) notFound();

  const coverPreviewUrl = await signedMediaUrl(supabase, note.cover_url);
  const mediaPreviews = await Promise.all(
    ((media ?? []) as NoteMedia[]).map(async (item) => ({
      id: item.id,
      url: item.url,
      sort_order: item.sort_order,
      signedUrl: await signedMediaUrl(supabase, item.url)
    }))
  );

  return (
    <div>
      <PageHeader title="编辑笔记" description="修改内容信息，或继续上传图片。" />
      {query.error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-white px-3 py-2 text-sm text-destructive">
          {query.error}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>笔记信息</CardTitle>
        </CardHeader>
        <CardContent>
          <NoteForm
            accounts={(accounts ?? []) as CreatorAccount[]}
            note={note as Note}
            coverPreviewUrl={coverPreviewUrl}
            mediaPreviews={mediaPreviews}
          />
        </CardContent>
      </Card>
    </div>
  );
}
