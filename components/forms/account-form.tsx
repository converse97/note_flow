import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { upsertAccountAction } from "@/lib/actions/accounts";
import type { CreatorAccount } from "@/lib/types";

export function AccountForm({ account }: { account?: CreatorAccount }) {
  return (
    <form action={upsertAccountAction} className="grid gap-4 sm:grid-cols-2">
      {account ? <input type="hidden" name="id" value={account.id} /> : null}
      <div className="space-y-2">
        <Label htmlFor={`platform-${account?.id ?? "new"}`}>平台</Label>
        <Select id={`platform-${account?.id ?? "new"}`} name="platform" defaultValue={account?.platform ?? "小红书"}>
          <option value="小红书">小红书</option>
          <option value="得物">得物</option>
          <option value="抖音">抖音</option>
          <option value="其他">其他</option>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`name-${account?.id ?? "new"}`}>账号名称</Label>
        <Input id={`name-${account?.id ?? "new"}`} name="name" defaultValue={account?.name} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`niche-${account?.id ?? "new"}`}>赛道</Label>
        <Select id={`niche-${account?.id ?? "new"}`} name="niche" defaultValue={account?.niche ?? "家居"}>
          <option value="家居">家居</option>
          <option value="穿搭">穿搭</option>
          <option value="美妆">美妆</option>
          <option value="数码">数码</option>
          <option value="探店">探店</option>
          <option value="其他">其他</option>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`followers-${account?.id ?? "new"}`}>当前粉丝数</Label>
        <Input id={`followers-${account?.id ?? "new"}`} name="followers" type="number" min="0" defaultValue={account?.followers ?? 0} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`positioning-${account?.id ?? "new"}`}>账号定位</Label>
        <Textarea id={`positioning-${account?.id ?? "new"}`} name="positioning" defaultValue={account?.positioning ?? ""} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor={`notes-${account?.id ?? "new"}`}>备注</Label>
        <Textarea id={`notes-${account?.id ?? "new"}`} name="notes" defaultValue={account?.notes ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit">{account ? "保存账号" : "创建账号"}</Button>
      </div>
    </form>
  );
}
