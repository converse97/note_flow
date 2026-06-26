"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const accountSchema = z.object({
  id: z.string().uuid().optional(),
  platform: z.enum(["小红书", "得物", "抖音", "其他"]),
  name: z.string().min(1, "账号名称不能为空"),
  niche: z.enum(["家居", "穿搭", "美妆", "数码", "探店", "其他"]),
  followers: z.coerce.number().int().nonnegative().default(0),
  positioning: z.string().optional(),
  notes: z.string().optional()
});

async function getUserId() {
  const supabase = await createClient();
  const {
    data: { user },
    error
  } = await supabase.auth.getUser();
  if (error || !user) redirect("/login");
  return { supabase, userId: user.id };
}

export async function upsertAccountAction(formData: FormData) {
  const parsed = accountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    redirect(`/accounts?error=${encodeURIComponent(parsed.error.issues[0]?.message ?? "表单无效")}`);
  }

  const { supabase, userId } = await getUserId();
  const payload = {
    user_id: userId,
    platform: parsed.data.platform,
    name: parsed.data.name,
    niche: parsed.data.niche,
    followers: parsed.data.followers,
    positioning: parsed.data.positioning || null,
    notes: parsed.data.notes || null
  };

  const result = parsed.data.id
    ? await supabase.from("creator_accounts").update(payload).eq("id", parsed.data.id).eq("user_id", userId)
    : await supabase.from("creator_accounts").insert(payload);

  if (result.error) {
    redirect(`/accounts?error=${encodeURIComponent(result.error.message)}`);
  }

  revalidatePath("/accounts");
  redirect("/accounts");
}

export async function deleteAccountAction(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const { supabase, userId } = await getUserId();

  const { error } = await supabase.from("creator_accounts").delete().eq("id", id).eq("user_id", userId);
  if (error) redirect(`/accounts?error=${encodeURIComponent(error.message)}`);

  revalidatePath("/accounts");
}
