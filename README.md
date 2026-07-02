# NoteFlow

NoteFlow 是一个面向小红书创作者的账号复盘与数据分析平台。产品基于 Next.js App Router、Supabase PostgreSQL/Auth/Storage 和 DeepSeek API 构建，目标是可直接部署到 Vercel 的 AI SaaS V1。

## 功能

- 邮箱注册、登录、退出
- Supabase RLS 按 `user_id` 隔离数据
- 多内容账号管理
- 笔记新增、编辑、删除、详情查看
- 封面和多图上传到 Supabase Storage `note-media`
- 浏览、点赞、收藏、评论、分享、涨粉、商品点击、成交等多次数据记录
- Excel / CSV 历史数据导入
- 千问视觉模型封面/组图分析 + DeepSeek 单篇笔记综合复盘
- Dashboard 和 AI 分析中心基础统计

## 技术栈

- Next.js App Router
- Tailwind CSS + shadcn/ui 风格组件
- Supabase PostgreSQL / Auth / Storage
- DeepSeek API
- Vercel

## 环境变量

复制 `.env.example` 为 `.env.local`：

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DEEPSEEK_API_KEY=
DASHSCOPE_API_KEY=
DASHSCOPE_BASE_URL=https://dashscope.aliyuncs.com/compatible-mode/v1
DASHSCOPE_VISION_MODEL=qwen3.7-plus
VISION_MAX_IMAGES=6
```

`SUPABASE_SERVICE_ROLE_KEY`、`DEEPSEEK_API_KEY` 和 `DASHSCOPE_API_KEY` 只能在服务端使用，不能添加 `NEXT_PUBLIC_` 前缀。

图片分析默认使用阿里云百炼的 `qwen3.7-plus`，并关闭深度思考以降低视觉分析延迟。创建百炼 API Key 后填写 `DASHSCOPE_API_KEY` 即可；如使用工作空间专属地址，可通过 `DASHSCOPE_BASE_URL` 覆盖默认地址。每次最多分析封面和正文图共 6 张，可通过 `VISION_MAX_IMAGES` 调整，最大为 10。

## Supabase 初始化

在 Supabase SQL Editor 或 CLI 中按顺序执行：

```text
supabase/migrations/202606260001_initial_schema.sql
supabase/migrations/202606260002_unique_ai_reports.sql
supabase/migrations/202606290001_add_dewu_commerce_metrics.sql
```

该 migration 会创建：

- `profiles`
- `creator_accounts`
- `notes`
- `note_media`
- `note_stats`
- `ai_reports`
- Storage bucket：`note-media`
- 所有表的 RLS policy
- 用户注册后自动写入 profile 的 trigger

## 本地运行

```bash
npm install
npm run dev
```

访问 `http://localhost:3000`。

## 导入字段

CSV / Excel 第一行字段名：

```text
account_name, platform, title, content, publish_time, views, likes, favorites, comments, shares, followers_gained, product_clicks, orders, item_visits, item_wants, tags
```

得物平台可额外导入 `item_visits`（好物访问）和 `item_wants`（好物想要）。其他平台导入这两个字段时会按 `0` 保存。

如果导入时账号不存在，可以先在「我的账号」创建，也可以在导入页勾选自动创建缺失账号。

## Vercel 部署

1. 将项目推送到 GitHub。
2. 在 Vercel 导入仓库。
3. 在 Vercel Project Settings 配置环境变量。
4. 确认 Supabase migration 已执行。
5. 部署。

构建命令使用默认 `npm run build`，输出由 Next.js/Vercel 自动处理。
