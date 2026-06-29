"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

export function AnalyzeNoteButton({ noteId }: { noteId: string }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function analyze() {
    setIsLoading(true);
    setError(null);
    const response = await fetch("/api/ai/analyze-note", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ noteId })
    });
    const body = await response.json();
    setIsLoading(false);

    if (!response.ok) {
      setError(body?.error?.message ?? "生成失败");
      return;
    }

    window.location.reload();
  }

  return (
    <div className="space-y-2">
      <Button type="button" onClick={analyze} disabled={isLoading}>
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        {isLoading ? "正在分析图片与内容" : "生成 AI 分析"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
