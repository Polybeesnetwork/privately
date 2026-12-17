import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function uid(prefix = "item") {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function formatBytes(bytes: number, digits = 1) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  return `${value.toFixed(index === 0 ? 0 : digits)} ${units[index]}`;
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "document";
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function parsePageRanges(value: string, pageCount: number): number[] {
  if (!value.trim()) return [];
  const pages = new Set<number>();
  const groups = value.split(",");
  for (const rawGroup of groups) {
    const group = rawGroup.trim();
    if (!group) continue;
    const match = group.match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!match) throw new Error(`“${group}” is not a valid page or range.`);
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end < 1 || start > pageCount || end > pageCount) {
      throw new Error(`Pages must be between 1 and ${pageCount}.`);
    }
    if (end < start) throw new Error(`“${group}” has a reversed range.`);
    for (let page = start; page <= end; page += 1) pages.add(page);
  }
  return [...pages].sort((a, b) => a - b);
}

export function friendlyPdfError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const lower = message.toLowerCase();
  if (lower.includes("incorrect") || lower.includes("enterprise drm")) return message;
  if (lower.includes("password") || lower.includes("encrypted")) {
    return "This PDF is password-protected. Use Unlock PDF with its password first.";
  }
  if (lower.includes("invalid pdf") || lower.includes("xref") || lower.includes("corrupt")) {
    return "This PDF appears damaged or uses an unsupported structure. Try another copy.";
  }
  return message || "The document could not be processed.";
}
