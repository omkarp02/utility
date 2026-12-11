import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { formatINR } from "@/lib/money";

export function Page({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`mx-auto w-full max-w-xl px-5 pb-36 pt-[max(env(safe-area-inset-top),1rem)] ${className}`}>{children}</main>;
}

/** Back on the left, the screen's title centred (it is the page's h1), an action on the right. */
export function TopBar({ back, title, right, onBlue }: { back?: string; title?: React.ReactNode; right?: React.ReactNode; onBlue?: boolean }) {
  return (
    <header className="relative flex h-14 items-center justify-between gap-2">
      {back ? (
        <Link
          href={back}
          aria-label="Back"
          className={`relative z-10 grid size-10 place-items-center rounded-full ${onBlue ? "bg-white/15 text-white hover:bg-white/25" : "bg-card text-ink shadow-[var(--shadow-card)] hover:text-brand"}`}
        >
          <ChevronLeft className="size-5" strokeWidth={2.25} />
        </Link>
      ) : <span />}
      {title ? (
        <h1 className={`display pointer-events-none absolute inset-x-16 truncate text-center text-[1.2rem] ${onBlue ? "text-white" : "text-ink"}`}>{title}</h1>
      ) : null}
      <div className="relative z-10 flex items-center">{right}</div>
    </header>
  );
}

// Pastel face-bubbles: [background, initials]. Stored member colours map onto these.
const BUBBLES: [string, string][] = [
  ["#c8f0dc", "#0f5e3e"],
  ["#ffd9c2", "#8a3a12"],
  ["#cbe6ff", "#11508a"],
  ["#ffd3e2", "#8e2350"],
  ["#e3f5b8", "#4a6310"],
  ["#c4f1f1", "#0e5e60"],
  ["#ffedb0", "#7a5600"],
  ["#dcd3ff", "#46309e"],
];
const LEGACY = ["#2F5D50", "#8A4B2E", "#3C4F7A", "#7A3E5C", "#5C6B2E", "#2E6A73", "#8C6A1F", "#5B4A86"];
export function bubbleColors(color: string): [string, string] {
  const i = LEGACY.indexOf(color);
  if (i >= 0) return BUBBLES[i];
  let h = 0;
  for (const c of color) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return BUBBLES[h % BUBBLES.length];
}

/** A person's face: their Google photo, otherwise a cartoon picked from their id or name. */
export function Avatar({ name, color, size = 36, dim, picture, seed }: { name: string; color: string; size?: number; dim?: boolean; picture?: string; seed?: string }) {
  const [bg] = bubbleColors(color);
  const src = picture || `/api/face/${encodeURIComponent(seed || name || "?")}`;
  return (
    <span aria-hidden className="inline-block shrink-0 overflow-hidden rounded-full" style={{ width: size, height: size, background: bg, opacity: dim ? 0.45 : 1 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" width={size} height={size} decoding="async" referrerPolicy="no-referrer" className={`size-full object-cover ${picture ? "" : "translate-y-[6%] scale-[1.08]"}`} />
    </span>
  );
}

/** Amount with direction carried by colour AND words. */
export function Signed({ paise, className = "" }: { paise: number; className?: string }) {
  if (paise === 0) return <span className={`num text-muted ${className}`}>settled</span>;
  return (
    <span className={`num ${paise > 0 ? "text-owed" : "text-owe"} ${className}`}>
      {paise > 0 ? "gets " : "owes "}
      {formatINR(Math.abs(paise))}
    </span>
  );
}

export function Money({ paise, className = "" }: { paise: number; className?: string }) {
  return <span className={`num ${className}`}>{formatINR(paise)}</span>;
}

export function ErrorText({ children }: { children?: React.ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-3 rounded-2xl bg-owe-bg px-4 py-3 text-sm font-medium text-owe">
      {children}
    </p>
  );
}

export function dayLabel(date: string): string {
  const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  const y = new Date(Date.now() + 330 * 60_000 - 86_400_000).toISOString().slice(0, 10);
  if (date === today) return "Today";
  if (date === y) return "Yesterday";
  const d = new Date(date + "T00:00:00Z");
  const sameYear = date.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }), timeZone: "UTC" });
}
