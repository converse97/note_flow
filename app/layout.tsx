import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "NoteFlow",
  description: "面向内容创作者的账号复盘与数据分析平台"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
