import Link from "next/link";

import { signInAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle className="text-xl">登录 NoteFlow</CardTitle>
        <CardDescription>进入你的创作者复盘工作台。</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={signInAction} className="space-y-4">
          {params.error ? (
            <p className="rounded-lg border border-destructive/30 bg-white px-3 py-2 text-sm text-destructive">
              {params.error}
            </p>
          ) : null}
          {params.message ? (
            <p className="rounded-lg border bg-white px-3 py-2 text-sm text-muted-foreground">
              {params.message}
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="email">邮箱</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">密码</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          <Button className="w-full" type="submit">
            登录
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            还没有账号？{" "}
            <Link href="/register" className="font-medium text-foreground underline-offset-4 hover:underline">
              注册
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
