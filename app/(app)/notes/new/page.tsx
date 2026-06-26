import Link from "next/link";
import { redirect } from "next/navigation";

import { NoteForm } from "@/components/forms/note-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { createClient } from "@/lib/supabase/server";
import type { CreatorAccount } from "@/lib/types";

export default async function NewNotePage() {
  const supabase = await createClient();
  const {
    data: { session }
  } = await supabase.auth.getSession();
  if (!session) redirect("/login");
  const { data: accounts } = await supabase.from("creator_accounts").select("*").eq("user_id", session.user.id);

  return (
    <div>
      <PageHeader title="新增笔记" description="录入内容信息、数据归属和图片素材。" />
      {accounts?.length ? (
        <Card>
          <CardHeader>
            <CardTitle>笔记信息</CardTitle>
          </CardHeader>
          <CardContent>
            <NoteForm accounts={accounts as CreatorAccount[]} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-5">
            <p className="mb-4 text-sm text-muted-foreground">请先创建内容账号，再新增笔记。</p>
            <Button asChild>
              <Link href="/accounts">创建账号</Link>
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
