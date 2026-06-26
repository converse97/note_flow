import type { SupabaseClient } from "@supabase/supabase-js";

export async function signedMediaUrl(supabase: SupabaseClient, pathOrUrl: string | null | undefined) {
  if (!pathOrUrl) return null;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) return pathOrUrl;

  const { data } = await supabase.storage.from("note-media").createSignedUrl(pathOrUrl, 60 * 10);
  return data?.signedUrl ?? null;
}
