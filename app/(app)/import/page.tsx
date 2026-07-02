import { FileUp } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader } from "@/components/ui/page-header";
import { importNotesAction } from "@/lib/actions/import";

export default async function ImportPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;

  return (
    <div>
      <PageHeader title="导入数据" description="支持 Excel / CSV 导入历史笔记数据。" />
      {params.error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-white px-3 py-2 text-sm text-destructive">
          {params.error}
        </p>
      ) : null}
      {params.message ? (
        <p className="mb-4 rounded-lg border bg-white px-3 py-2 text-sm text-muted-foreground">
          {params.message}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>上传文件</CardTitle>
          <CardDescription>
            字段：account_name, platform, title, content, publish_time, views, likes, favorites, comments, shares, followers_gained, product_clicks, orders, item_visits, item_wants, tags
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={importNotesAction} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="file">Excel / CSV 文件</Label>
              <Input id="file" name="file" type="file" accept=".csv,.xlsx,.xls" required />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input name="createMissing" type="checkbox" className="h-4 w-4 rounded border" />
              导入时自动创建不存在的账号
            </label>
            <Button type="submit">
              <FileUp className="h-4 w-4" aria-hidden="true" />
              开始导入
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
