import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { signOutAction } from "@/lib/actions/auth";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) redirect("/login");
  const deepSeekConfigured = Boolean(process.env.DEEPSEEK_API_KEY);
  const visionConfigured = Boolean(process.env.DASHSCOPE_API_KEY);

  return (
    <div>
      <PageHeader title="设置" description="查看当前账户和服务端配置状态。" />
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>账户与集成</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between rounded-lg border p-4">
            <span className="text-sm text-muted-foreground">用户邮箱</span>
            <span className="text-sm font-medium">{session.user.email}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-4">
            <span className="text-sm text-muted-foreground">DeepSeek API</span>
            <span className="text-sm font-medium">{deepSeekConfigured ? "已配置" : "未配置"}</span>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-4">
            <span className="text-sm text-muted-foreground">Qwen-VL 图片分析</span>
            <span className="text-sm font-medium">{visionConfigured ? "已配置" : "未配置"}</span>
          </div>
          <form action={signOutAction}>
            <Button type="submit" variant="secondary">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              退出登录
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
