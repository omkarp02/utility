import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { formatINR } from "@/lib/money";

export function Page({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <main className={`mx-auto w-full max-w-xl px-5 pb-36 pt-[max(env(safe-area-inset-top),1rem)] ${className}`}>{children}</main>;
}

export function TopBar({ back, title, right }: { back?: string; title?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <header className="flex h-14 items-center gap-2">
      {back ? (
        <Link href={back} aria-label="Back" className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-card">
          <ChevronLeft className="size-5" strokeWidth={2} />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1 truncate text-[0.95rem] font-medium text-muted">{title}</div>
      {right}
    </header>
  );
}

export function Avatar({ name, color, size = 36, dim }: { name: string; color: string; size?: number; dim?: boolean }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: color, fontSize: size * 0.38, opacity: dim ? 0.45 : 1 }}
    >
      {initials || "?"}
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
    <p role="alert" className="mt-3 rounded-xl bg-owe-bg px-4 py-3 text-sm text-owe">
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
