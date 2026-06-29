import Papa from "papaparse";
import * as XLSX from "xlsx";
import { z } from "zod";

export const importRowSchema = z.object({
  account_name: z.string().min(1),
  platform: z.string().default("小红书"),
  title: z.string().min(1),
  content: z.string().optional().default(""),
  publish_time: z.string().optional().default(""),
  views: z.coerce.number().int().nonnegative().default(0),
  likes: z.coerce.number().int().nonnegative().default(0),
  favorites: z.coerce.number().int().nonnegative().default(0),
  comments: z.coerce.number().int().nonnegative().default(0),
  shares: z.coerce.number().int().nonnegative().default(0),
  followers_gained: z.coerce.number().int().nonnegative().default(0),
  product_clicks: z.coerce.number().int().nonnegative().default(0),
  orders: z.coerce.number().int().nonnegative().default(0),
  item_visits: z.coerce.number().int().nonnegative().default(0),
  item_wants: z.coerce.number().int().nonnegative().default(0),
  tags: z.string().optional().default("")
});

export type ImportRow = z.infer<typeof importRowSchema>;

export async function parseImportFile(file: File) {
  const name = file.name.toLowerCase();
  const buffer = await file.arrayBuffer();

  if (name.endsWith(".csv")) {
    const text = new TextDecoder("utf-8").decode(buffer);
    const parsed = Papa.parse<Record<string, unknown>>(text, {
      header: true,
      skipEmptyLines: true
    });
    if (parsed.errors.length) throw new Error(parsed.errors[0].message);
    return parsed.data.map((row) => importRowSchema.parse(row));
  }

  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  return rows.map((row) => importRowSchema.parse(row));
}
