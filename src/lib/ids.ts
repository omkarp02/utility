import { randomBytes } from "node:crypto";
export function token(bytes = 16): string {
  return randomBytes(bytes).toString("base64url");
}
export const AVATAR_COLORS = ["#2F5D50", "#8A4B2E", "#3C4F7A", "#7A3E5C", "#5C6B2E", "#2E6A73", "#8C6A1F", "#5B4A86"];
export function pickColor(seed: string): string {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}
