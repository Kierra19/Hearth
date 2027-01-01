import { MAX_SEND } from "@/lib/study/types";

const MAX_FILE = 5_000_000;

export type Extracted = {
  name: string;
  text: string;
  truncated: boolean;
  json: boolean;
};

const AMP = "&";

function named(name: string): RegExp {
  return new RegExp(`${AMP}${name};`, "gi");
}

function decode(text: string): string {
  return text
    .replace(named("nbsp"), " ")
    .replace(named("lt"), "<")
    .replace(named("gt"), ">")
    .replace(named("quot"), '"')
    .replace(named("#39"), "'")
    .replace(named("apos"), "'")
    .replace(new RegExp(`${AMP}#(\\d+);`, "g"), (_, code: string) => {
      const n = Number(code);
      return n > 0 && n < 65536 ? String.fromCharCode(n) : "";
    })
    .replace(named("amp"), AMP);
}

export function htmlToText(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr|section|article|blockquote)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<[^>]+>/g, " ");
  return decode(stripped);
}

function tidy(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function extractFile(file: File): Promise<Extracted> {
  const name = file.name || "notes";
  const lower = name.toLowerCase();
  if (
    lower.endsWith(".pdf") ||
    lower.endsWith(".doc") ||
    lower.endsWith(".docx") ||
    lower.endsWith(".ppt") ||
    lower.endsWith(".pptx") ||
    file.type.startsWith("image/") ||
    file.type.startsWith("audio/") ||
    file.type.startsWith("video/")
  ) {
    throw new Error(
      "Hearth reads .txt, .md, .html, .csv, and .json offline. Export that file as text or HTML first.",
    );
  }
  if (file.size > MAX_FILE) {
    throw new Error("That file is too large to hold in memory. Split it into smaller parts.");
  }
  const raw = await file.text();
  return extractString(name, raw);
}

export function extractString(name: string, raw: string): Extracted {
  if (raw.length > MAX_FILE) {
    throw new Error("That text is too large to hold in memory. Paste a shorter section.");
  }
  const trimmed = raw.trim();
  const lower = name.toLowerCase();
  const json = lower.endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  let text = raw;
  if (!json && (lower.endsWith(".html") || lower.endsWith(".htm") || trimmed.startsWith("<"))) {
    text = htmlToText(raw);
  }
  text = tidy(text);
  if (!text) throw new Error("That file had no readable text.");
  return {
    name,
    text: text.slice(0, json ? MAX_FILE : MAX_SEND),
    truncated: !json && text.length > MAX_SEND,
    json,
  };
}
