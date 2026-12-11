import Link from "next/link";
import { Plus } from "lucide-react";
import { Avatar } from "./ui";

type Face = { id: string; name: string; color: string; picture?: string };

// Spots on two rings, picked so faces never collide and the layout looks hand-placed.
// [angle in degrees from 12 o'clock, ring (0 = outer, 1 = inner), size scale]
const SPOTS: [number, 0 | 1, number][] = [
  [-38, 0, 1.15], [28, 1, 0.8], [62, 0, 1.25], [140, 0, 0.95], [196, 0, 1.1], [258, 1, 0.85], [236, 0, 0.7], [104, 1, 0.75],
  [-80, 1, 0.7], [300, 0, 0.8], [170, 1, 0.7], [0, 0, 0.75],
];

/** Members arranged around a central "+", like a table of friends. */
export function Orbit({ faces, addHref, addLabel = "Add people", size = 320, base = 60 }: { faces: Face[]; addHref?: string; addLabel?: string; size?: number; base?: number }) {
  const shown = faces.slice(0, SPOTS.length);
  const extra = faces.length - shown.length;
  return (
    <div className="relative mx-auto aspect-square w-full" style={{ maxWidth: size }}>
      <span aria-hidden className="absolute inset-[6%] rounded-full border border-line-2" />
      <span aria-hidden className="absolute inset-[22%] rounded-full border border-dashed border-line-2" />
      {shown.map((f, i) => {
        const [deg, ring, scale] = SPOTS[i];
        const r = ring === 0 ? 44 : 28;
        const a = (deg * Math.PI) / 180;
        const px = Math.round(base * scale);
        return (
          <span
            key={f.id}
            className={`grow absolute -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[var(--shadow-card)] ring-card ${size < 160 ? "ring-2" : "ring-4"}`}
            style={{ left: `${50 + r * Math.sin(a)}%`, top: `${50 - r * Math.cos(a)}%`, animationDelay: `${i * 40}ms` }}
            title={f.name}
          >
            <Avatar name={f.name} color={f.color} picture={f.picture} size={px} />
          </span>
        );
      })}
      {addHref ? (
        <Link href={addHref} aria-label={addLabel} className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-card text-brand shadow-[var(--shadow-lift)] transition-transform hover:scale-105 active:scale-95">
          <Plus className="size-7" strokeWidth={2} />
        </Link>
      ) : (
        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center">
          <span className="display num block leading-none text-brand" style={{ fontSize: Math.max(14, size * 0.13) }}>{faces.length}</span>
        </span>
      )}
      {extra > 0 && size >= 160 ? <span className="absolute bottom-[4%] right-[8%] rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">+{extra}</span> : null}
    </div>
  );
}

/** A face with a ring that fills as they pay back: mint when settled. */
export function PayFace({ name, color, picture, paid, size = 60, dim }: { name: string; color: string; picture?: string; paid: number; size?: number; dim?: boolean }) {
  const stroke = 3.5;
  const box = size + stroke * 2 + 6;
  const r = box / 2 - stroke / 2;
  const c = 2 * Math.PI * r;
  const done = paid >= 1;
  return (
    <span className="relative inline-grid place-items-center" style={{ width: box, height: box }}>
      <svg aria-hidden width={box} height={box} className="absolute inset-0 -rotate-90">
        <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke="var(--color-line)" strokeWidth={stroke} />
        {paid > 0 ? (
          <circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke={done ? "var(--color-owed)" : "var(--color-brand)"} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${c * Math.min(paid, 1)} ${c}`} />
        ) : null}
      </svg>
      <Avatar name={name} color={color} picture={picture} size={size} dim={dim} />
    </span>
  );
}
