"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { parseTags } from "@/lib/utils";

const noteSchema = z.object({
  id: z.string().uuid().optional(),
  account_id: z.string().uuid("请选择所属账号"),
  title: z.string().min(1, "标题不能为空"),
  content: z.string().optional(),
  tags: z.string().optional(),
  publish_time: z.string().optional(),
  note_type: z.enum(["图文", "视频"]),
  has_product: z.enum(["true", "false"]).transform((value) => value === "true").default("false"),
  product_name: z.string().optional()
});

const statsSchema = z.object({
  note_id: z.string().uuid(),
  record_label: z.string().min(1, "记录标签不能为空"),
  record_time: z.string().min(1, "记录时间不能为空"),
  views: z.coerce.number().int().nonnegative().default(0),
  likes: z.coerce.number().int().nonnegative().default(0),
  favorites: z.coerce.number().int().nonnegative().default(0),
  comments: z.coerce.number().int().nonnegative().default(0),
  shares: z.coerce.number().int().nonnegative().default(0),
  followers_gained: z.coerce.number().int().nonnegative().default(0),
  product_clicks: z.coerce.number().int().nonnegative().default(0),
  orders: z.coerce.number().int().nonnegative().default(0),
  item_visits: z.coerce.number().int().nonnegative().default(0),
  item_wants: z.coerce.number().int().nonnegative().default(0)
});

async function getUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, user };
}

async function uploadImage(supabase: Awaited<ReturnType<typeof createClient>>, file: File, path: string) {
  if (!file.size) return null;

  const { error } = await supabase.storage.from("note-media").upload(path, file, {
    upsert: true,
    contentType: file.type
  });
  if (error) throw new Error(error.message);

  return path;
}

async function deleteSelectedMedia(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  noteId: string,
  mediaIds: string[]
) {
  if (!mediaIds.length) return;

  const { data: media, error: selectError } = await supabase
    .from("note_media")
    .select("id,url")
    .eq("user_id", userId)
    .eq("note_id", noteId)
    .eq("media_type", "image")
    .in("id", mediaIds);

  if (selectError) throw new Error(selectError.message);
  if (!media?.length) return;

  const storagePaths = media.map((item) => item.url).filter((url) => !/^https?:\/\//.test(url));
  if (storagePaths.length) {
    const { error: storageError } = await supabase.storage.from("note-media").remove(storagePaths);
    if (storageError) throw new Error(storageError.message);
  }

  const { error: deleteError } = await supabase
    .from("note_media")
    .delete()
    .eq("user_id", userId)
    .eq("note_id", noteId)
    .in(
      "id",
      media.map((item) => item.id)
    );

  if (deleteError) throw new Error(deleteError.message);
}

export async function saveNoteAction(formData: FormData) {
  const parsed = noteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(`/notes?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "表单无效")}`);
  }

  const { supabase, user } = await getUser();
  const notePayload = {
    user_id: user.id,
    account_id: parsed.data.account_id,
    title: parsed.data.title,
    content: parsed.data.content || null,
    tags: parseTags(parsed.data.tags ?? ""),
    publish_time: parsed.data.publish_time ? new Date(parsed.data.publish_time).toISOString() : null,
    note_type: parsed.data.note_type,
    has_product: parsed.data.has_product,
    product_name: parsed.data.has_product ? parsed.data.product_name || null : null
  };

  const noteResult = parsed.data.id
    ? await supabase
        .from("notes")
        .update(notePayload)
        .eq("id", parsed.data.id)
        .eq("user_id", user.id)
        .select("id")
        .single()
    : await supabase.from("notes").insert(notePayload).select("id").single();

  if (noteResult.error) redirect(`/notes?error=${encodeURIComponent(noteResult.error.message)}`);

  const noteId = noteResult.data.id;
  const cover = formData.get("cover") as File | null;
  const imageFiles = formData.getAll("images").filter((item): item is File => item instanceof File && item.size > 0);
  const deleteMediaIds = formData
    .getAll("delete_media_ids")
    .map(String)
    .filter((id) => z.string().uuid().safeParse(id).success);

  try {
    await deleteSelectedMedia(supabase, user.id, noteId, deleteMediaIds);

    if (cover?.size) {
      const ext = cover.name.split(".").pop() || "jpg";
      const coverUrl = await uploadImage(supabase, cover, `${user.id}/${noteId}/cover.${ext}`);
      await supabase
        .from("notes")
        .update({ cover_url: coverUrl })
        .eq("id", noteId)
        .eq("user_id", user.id);
      await supabase.from("note_media").upsert({
        user_id: user.id,
        note_id: noteId,
        media_type: "cover",
        url: coverUrl,
        sort_order: 0
      });
    }

    for (const [index, file] of imageFiles.entries()) {
      const ext = file.name.split(".").pop() || "jpg";
      const url = await uploadImage(supabase, file, `${user.id}/${noteId}/images/${Date.now()}-${index}.${ext}`);
      await supabase.from("note_media").insert({
        user_id: user.id,
        note_id: noteId,
        media_type: "image",
        url,
        sort_order: index + 1
      });
    }
  } catch (error) {
    redirect(`/notes/${noteId}/edit?error=${encodeURIComponent(error instanceof Error ? error.message : "图片上传失败")}`);
  }

  revalidatePath("/notes");
  redirect(`/notes/${noteId}`);
}

export async function deleteNoteAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, user } = await getUser();
  const { error } = await supabase.from("notes").delete().eq("id", id).eq("user_id", user.id);
  if (error) redirect(`/notes?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/notes");
}

export async function addStatsAction(formData: FormData) {
  const parsed = statsSchema.safeParse(Object.fromEntries(formData));
  const noteId = String(formData.get("note_id") ?? "");
  if (!parsed.success) {
    redirect(`/notes/${noteId}?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "表单无效")}`);
  }

  const { supabase, user } = await getUser();
  const { data: note, error: noteError } = await supabase
    .from("notes")
    .select("creator_accounts(platform)")
    .eq("id", parsed.data.note_id)
    .eq("user_id", user.id)
    .single();

  if (noteError || !note) {
    redirect(`/notes/${parsed.data.note_id}?error=${encodeURIComponent("笔记不存在")}`);
  }

  const creatorAccount = Array.isArray(note.creator_accounts)
    ? note.creator_accounts[0]
    : note.creator_accounts;
  const isDewu = creatorAccount?.platform === "得物";
  const { error } = await supabase.from("note_stats").insert({
    user_id: user.id,
    note_id: parsed.data.note_id,
    record_label: parsed.data.record_label,
    record_time: new Date(parsed.data.record_time).toISOString(),
    views: parsed.data.views,
    likes: parsed.data.likes,
    favorites: parsed.data.favorites,
    comments: parsed.data.comments,
    shares: parsed.data.shares,
    followers_gained: parsed.data.followers_gained,
    product_clicks: parsed.data.product_clicks,
    orders: parsed.data.orders,
    item_visits: isDewu ? parsed.data.item_visits : 0,
    item_wants: isDewu ? parsed.data.item_wants : 0
  });

  if (error) redirect(`/notes/${parsed.data.note_id}?error=${encodeURIComponent(error.message)}`);
  revalidatePath(`/notes/${parsed.data.note_id}`);
}
