"use server";

import { redirect } from "next/navigation";

import { parseImportFile } from "@/lib/import/parse";
import { createClient } from "@/lib/supabase/server";
import { parseTags } from "@/lib/utils";

export async function importNotesAction(formData: FormData) {
  const file = formData.get("file") as File | null;
  const createMissing = formData.get("createMissing") === "on";

  if (!file?.size) redirect("/import?error=请选择 Excel 或 CSV 文件");

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let rows;
  try {
    rows = await parseImportFile(file);
  } catch (error) {
    redirect(`/import?error=${encodeURIComponent(error instanceof Error ? error.message : "文件解析失败")}`);
  }

  const { data: existingAccounts } = await supabase
    .from("creator_accounts")
    .select("*")
    .eq("user_id", user.id);

  const accountsByName = new Map((existingAccounts ?? []).map((account) => [account.name, account]));
  const missingNames = Array.from(new Set(rows.map((row) => row.account_name).filter((name) => !accountsByName.has(name))));

  if (missingNames.length && !createMissing) {
    redirect(`/import?error=${encodeURIComponent(`以下账号不存在：${missingNames.join("、")}。请先创建账号，或勾选自动创建。`)}`);
  }

  for (const name of missingNames) {
    const source = rows.find((row) => row.account_name === name)!;
    const { data: created, error } = await supabase
      .from("creator_accounts")
      .insert({
        user_id: user.id,
        name,
        platform: ["小红书", "得物", "抖音", "其他"].includes(source.platform) ? source.platform : "其他",
        niche: "其他",
        followers: 0
      })
      .select("*")
      .single();
    if (error) redirect(`/import?error=${encodeURIComponent(error.message)}`);
    accountsByName.set(name, created);
  }

  for (const row of rows) {
    const account = accountsByName.get(row.account_name);
    if (!account) continue;
    const { data: note, error } = await supabase
      .from("notes")
      .insert({
        user_id: user.id,
        account_id: account.id,
        title: row.title,
        content: row.content,
        publish_time: row.publish_time ? new Date(row.publish_time).toISOString() : null,
        note_type: "图文",
        has_product: row.product_clicks > 0 || row.orders > 0,
        tags: parseTags(row.tags)
      })
      .select("id")
      .single();
    if (error) redirect(`/import?error=${encodeURIComponent(error.message)}`);

    await supabase.from("note_stats").insert({
      user_id: user.id,
      note_id: note.id,
      record_label: "导入数据",
      record_time: row.publish_time ? new Date(row.publish_time).toISOString() : new Date().toISOString(),
      views: row.views,
      likes: row.likes,
      favorites: row.favorites,
      comments: row.comments,
      shares: row.shares,
      followers_gained: row.followers_gained,
      product_clicks: row.product_clicks,
      orders: row.orders,
      item_visits: account.platform === "得物" ? row.item_visits : 0,
      item_wants: account.platform === "得物" ? row.item_wants : 0
    });
  }

  redirect(`/import?message=${encodeURIComponent(`成功导入 ${rows.length} 篇笔记`)}`);
}
