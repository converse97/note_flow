import { Trash2 } from "lucide-react";
import { redirect } from "next/navigation";

import { AccountForm } from "@/components/forms/account-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { deleteAccountAction } from "@/lib/actions/accounts";
import { createClient } from "@/lib/supabase/server";
import type { CreatorAccount } from "@/lib/types";
import { formatNumber } from "@/lib/utils";

export default async function AccountsPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) redirect("/login");

  const { data: accounts, error } = await supabase
    .from("creator_accounts")
    .select("*")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false });

  return (
    <div>
      <PageHeader title="我的账号" description="管理不同平台和赛道的内容账号。" />
      {params.error || error ? (
        <p className="mb-4 rounded-lg border border-destructive/30 bg-white px-3 py-2 text-sm text-destructive">
          {params.error ?? error?.message}
        </p>
      ) : null}
      <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>创建账号</CardTitle>
            <CardDescription>一个用户可以管理多个内容账号。</CardDescription>
          </CardHeader>
          <CardContent>
            <AccountForm />
          </CardContent>
        </Card>
        <div className="space-y-4">
          {accounts?.length ? (
            (accounts as CreatorAccount[]).map((account) => (
              <Card key={account.id}>
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle>{account.name}</CardTitle>
                    <CardDescription>
                      {account.platform} · {account.niche} · {formatNumber(account.followers)} 粉丝
                    </CardDescription>
                  </div>
                  <form action={deleteAccountAction}>
                    <input type="hidden" name="id" value={account.id} />
                    <Button type="submit" variant="ghost" size="icon" aria-label="删除账号">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </form>
                </CardHeader>
                <CardContent>
                  <AccountForm account={account} />
                </CardContent>
              </Card>
            ))
          ) : (
            <EmptyState title="还没有内容账号" description="先创建一个小红书账号，再开始录入笔记数据。" />
          )}
        </div>
      </div>
    </div>
  );
}
