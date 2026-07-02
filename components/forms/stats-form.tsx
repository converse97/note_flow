import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { addStatsAction } from "@/lib/actions/notes";
import { statsFieldsForPlatform } from "@/lib/note-stats";
import type { Platform } from "@/lib/types";

export function StatsForm({ noteId, platform }: { noteId: string; platform: Platform }) {
  const statsFields = statsFieldsForPlatform(platform);
  return (
    <form action={addStatsAction} className="grid gap-4 sm:grid-cols-4">
      <input type="hidden" name="note_id" value={noteId} />
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="record_label">记录时间点</Label>
        <Input id="record_label" name="record_label" placeholder="发布后 24 小时" required />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="record_time">记录时间</Label>
        <Input id="record_time" name="record_time" type="datetime-local" required />
      </div>
      {statsFields.map(([name, label]) => (
        <div className="space-y-2" key={name}>
          <Label htmlFor={name}>{label}</Label>
          <Input id={name} name={name} type="number" min="0" defaultValue={0} />
        </div>
      ))}
      <div className="sm:col-span-4">
        <Button type="submit">添加数据记录</Button>
      </div>
    </form>
  );
}
