import Image from "next/image";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { saveNoteAction } from "@/lib/actions/notes";
import type { CreatorAccount, Note, NoteMedia } from "@/lib/types";

type ExistingMediaPreview = Pick<NoteMedia, "id" | "url" | "sort_order"> & {
  signedUrl: string | null;
};

export function NoteForm({
  accounts,
  note,
  coverPreviewUrl,
  mediaPreviews = []
}: {
  accounts: CreatorAccount[];
  note?: Note;
  coverPreviewUrl?: string | null;
  mediaPreviews?: ExistingMediaPreview[];
}) {
  return (
    <form action={saveNoteAction} className="grid gap-5 sm:grid-cols-2">
      {note ? <input type="hidden" name="id" value={note.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor="account_id">所属账号</Label>
        <Select id="account_id" name="account_id" defaultValue={note?.account_id} required>
          <option value="">请选择账号</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.platform} · {account.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="note_type">笔记类型</Label>
        <Select id="note_type" name="note_type" defaultValue={note?.note_type ?? "图文"}>
          <option value="图文">图文</option>
          <option value="视频">视频</option>
        </Select>
      </div>

      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="title">标题</Label>
        <Input id="title" name="title" defaultValue={note?.title} required />
      </div>

      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="content">正文</Label>
        <Textarea id="content" name="content" defaultValue={note?.content ?? ""} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="tags">标签</Label>
        <Input id="tags" name="tags" defaultValue={note?.tags?.join(" ") ?? ""} placeholder="家居 收纳 好物" />
      </div>

      <div className="space-y-2">
        <Label htmlFor="publish_time">发布时间</Label>
        <Input
          id="publish_time"
          name="publish_time"
          type="datetime-local"
          defaultValue={note?.publish_time ? note.publish_time.slice(0, 16) : ""}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="has_product">是否带商品</Label>
        <Select id="has_product" name="has_product" defaultValue={note?.has_product ? "true" : "false"}>
          <option value="false">否</option>
          <option value="true">是</option>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="product_name">商品名称</Label>
        <Input id="product_name" name="product_name" defaultValue={note?.product_name ?? ""} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="cover">封面图上传</Label>
        <Input id="cover" name="cover" type="file" accept="image/*" />
        {coverPreviewUrl ? (
          <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">当前封面</p>
            <Image
              src={coverPreviewUrl}
              alt="当前封面"
              width={112}
              height={112}
              className="h-28 w-28 rounded-lg object-cover"
            />
          </div>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="images">多图上传</Label>
        <Input id="images" name="images" type="file" accept="image/*" multiple />
        {mediaPreviews.length ? (
          <div className="space-y-2 rounded-xl border bg-muted/20 p-3">
            <p className="text-xs text-muted-foreground">已上传图片</p>
            <div className="grid grid-cols-4 gap-2">
              {mediaPreviews.map((media) =>
                media.signedUrl ? (
                  <label key={media.id} className="relative block cursor-pointer overflow-hidden rounded-lg">
                    <Image
                      src={media.signedUrl}
                      alt={`已上传图片 ${media.sort_order}`}
                      width={96}
                      height={96}
                      className="aspect-square w-full object-cover"
                    />
                    <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-black/70 px-2 py-1 text-xs text-white">
                      <input
                        type="checkbox"
                        name="delete_media_ids"
                        value={media.id}
                        className="h-3.5 w-3.5 rounded border-white/70"
                      />
                      删除
                    </span>
                  </label>
                ) : null
              )}
            </div>
            <p className="text-xs text-muted-foreground">勾选后点击保存笔记，图片会被删除。</p>
          </div>
        ) : null}
      </div>

      <div className="sm:col-span-2">
        <Button type="submit">{note ? "保存笔记" : "新增笔记"}</Button>
      </div>
    </form>
  );
}
