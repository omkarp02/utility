"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { Camera, Check, X, Minus, Plus, ChevronDown, Loader2, Image as ImageIcon } from "lucide-react";
import { saveExpense } from "@/app/actions/expenses";
import { computeSplits, formatINR, parseAmount, paiseToInput, SplitError, type SplitMode } from "@/lib/money";
import { Avatar, ErrorText } from "@/components/ui";
import { CategoryIcon } from "@/components/category-icon";
import type { ClientMember } from "@/lib/groups";

const CATS = [
  ["food", "Food"], ["travel", "Travel"], ["stay", "Stay"], ["fuel", "Fuel"], ["groceries", "Groceries"],
  ["shopping", "Shopping"], ["fun", "Fun"], ["bills", "Bills"], ["other", "Other"],
] as const;

const GUESS: [RegExp, string][] = [
  [/(dinner|lunch|breakfast|food|restaurant|cafe|coffee|chai|swiggy|zomato|pizza|biryani|drinks?|beer|bar|snacks?)/i, "food"],
  [/(cab|uber|ola|taxi|flight|train|bus|auto|metro|toll|parking|ticket)/i, "travel"],
  [/(hotel|stay|airbnb|room|hostel|resort|homestay)/i, "stay"],
  [/(fuel|petrol|diesel|gas)/i, "fuel"],
  [/(grocer|vegetables|milk|blinkit|zepto|bigbasket|dmart)/i, "groceries"],
  [/(rent|electricity|wifi|internet|bill|maid|water)/i, "bills"],
  [/(movie|game|party|trek|activity|entry|club)/i, "fun"],
  [/(shop|amazon|flipkart|clothes|gift)/i, "shopping"],
];

export type ExpenseInitial = {
  expenseId: string;
  version: number;
  description: string;
  category: string;
  amount: number;
  date: string;
  paidBy: string;
  mode: SplitMode;
  splits: { memberId: string; amount: number; weight?: number }[];
  receiptUrl?: string;
  note?: string;
};

function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

async function toJpeg(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const max = 1800;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.82));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** `tracker`: a spend-tracker group, where you only note who was there (always an equal split). */
type FormProps = { groupId: string; members: ClientMember[]; meId: string; initial?: ExpenseInitial; tracker?: boolean };

/**
 * Next.js keeps visited pages alive (React Activity), so a form would come back with the last
 * expense's values and idempotency key. Remount it with fresh state after every successful save.
 */
export function ExpenseForm(props: FormProps) {
  const [round, setRound] = useState(0);
  return <ExpenseFormInner key={round} {...props} onSaved={() => setRound((r) => r + 1)} />;
}

function ExpenseFormInner({ groupId, members, meId, initial, onSaved, tracker }: FormProps & { onSaved: () => void }) {
  const router = useRouter();
  const [clientId] = useState(() => crypto.randomUUID());
  const [pending, startSave] = useTransition();
  const [error, setError] = useState<string>();

  // People who can appear: active members, plus anyone already on this expense.
  const onExpense = new Set(initial ? [initial.paidBy, ...initial.splits.map((s) => s.memberId)] : []);
  const people = members.filter((m) => !m.removed || onExpense.has(m.id));
  const activeIds = members.filter((m) => !m.removed).map((m) => m.id);

  const [amountText, setAmountText] = useState(initial ? paiseToInput(initial.amount) : "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [category, setCategory] = useState(initial?.category ?? "other");
  const [catTouched, setCatTouched] = useState(!!initial);
  const [paidBy, setPaidBy] = useState(initial?.paidBy ?? meId);
  const [date, setDate] = useState(initial?.date ?? today());
  const [note, setNote] = useState(initial?.note ?? "");
  const [moreOpen, setMoreOpen] = useState(!!initial?.note);
  const [mode, setMode] = useState<SplitMode>(initial?.mode ?? "equal");

  // New bills default to everyone currently in the group, so late joiners are never left out.
  const [included, setIncluded] = useState<Set<string>>(new Set(initial ? initial.splits.map((s) => s.memberId) : activeIds));
  const [exact, setExact] = useState<Record<string, string>>(() =>
    Object.fromEntries(initial?.mode === "exact" ? initial.splits.map((s) => [s.memberId, paiseToInput(s.amount)]) : []),
  );
  const [shares, setShares] = useState<Record<string, number>>(() =>
    Object.fromEntries(people.map((m) => [m.id, initial?.mode === "shares" ? (initial.splits.find((s) => s.memberId === m.id)?.weight ?? 0) : included.has(m.id) ? 1 : 0])),
  );

  const [receiptUrl, setReceiptUrl] = useState(initial?.receiptUrl ?? "");
  const [preview, setPreview] = useState(initial?.receiptUrl ?? "");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const camRef = useRef<HTMLInputElement>(null);
  const [pickOpen, setPickOpen] = useState(false);
  useEffect(() => {
    if (!pickOpen) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.("[role=menu],[aria-haspopup=menu]")) setPickOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPickOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [pickOpen]);

  const amount = parseAmount(amountText);
  const isSum = amountText.includes("+") && amount !== null;

  const participants = useMemo(() => {
    if (mode === "equal") return people.filter((m) => included.has(m.id)).map((m) => ({ memberId: m.id }));
    if (mode === "shares") return people.map((m) => ({ memberId: m.id, value: shares[m.id] ?? 0 }));
    return people.map((m) => ({ memberId: m.id, value: parseAmount(exact[m.id] || "0") ?? NaN }));
  }, [mode, people, included, shares, exact]);

  const preview_ = useMemo(() => {
    if (!amount) return { map: new Map<string, number>(), err: undefined as string | undefined };
    try {
      if (participants.some((p) => "value" in p && Number.isNaN(p.value))) return { map: new Map(), err: "Check the amounts" };
      const s = computeSplits(amount, mode, participants);
      return { map: new Map(s.map((x) => [x.memberId, x.amount])), err: undefined };
    } catch (e) {
      return { map: new Map(), err: e instanceof SplitError ? e.message : "Check the split" };
    }
  }, [amount, mode, participants]);

  const exactAssigned = mode === "exact" ? people.reduce((a, m) => a + (parseAmount(exact[m.id] || "0") ?? 0), 0) : 0;

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError(undefined);
    setUploading(true);
    setPreview(URL.createObjectURL(f));
    try {
      const jpeg = await toJpeg(f).catch(() => f);
      const blob = await upload(`receipts/${groupId}/${clientId}.jpg`, jpeg, {
        access: "public",
        handleUploadUrl: "/api/upload",
        clientPayload: JSON.stringify({ groupId }),
        contentType: "image/jpeg",
      });
      setReceiptUrl(blob.url);
    } catch {
      setPreview("");
      setReceiptUrl("");
      setError("Couldn't upload the photo. You can save without it and add it later.");
    } finally {
      setUploading(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    if (!amount) return setError("Enter how much it was");
    if (!description.trim()) return setError("Add a short description, like “Dinner at Fisherman's Wharf”");
    if (preview_.err) return setError(preview_.err);
    startSave(async () => {
      const res = await saveExpense(groupId, {
        clientId,
        expenseId: initial?.expenseId,
        version: initial?.version,
        description,
        category,
        amount: amountText,
        date,
        paidBy,
        mode,
        participants: participants.map((p) => ({
          memberId: p.memberId,
          value: mode === "exact" ? exact[p.memberId] || "0" : mode === "shares" ? String(shares[p.memberId] ?? 0) : undefined,
        })),
        receiptUrl,
        note,
      });
      if (res.error) return setError(res.error);
      onSaved();
      router.push(initial ? `/g/${groupId}/e/${initial.expenseId}` : `/g/${groupId}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="mt-2">
      {/* Amount */}
      <label htmlFor="amount" className="sr-only">Amount</label>
      <div className="card flex items-baseline justify-center gap-1 px-5 pb-4 pt-6 focus-within:shadow-[0_0_0_2px_var(--color-brand)]">
        <span className="display text-[2.4rem] text-muted">₹</span>
        <input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={!initial}
          value={amountText}
          onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,+ ]/g, ""))}
          placeholder="0"
          className="display num w-auto min-w-[1ch] max-w-full bg-transparent text-[3.4rem] outline-none placeholder:text-line-2"
          style={{ fieldSizing: "content" } as React.CSSProperties}
        />
      </div>
      <div className="mt-2 h-5 text-center text-sm text-muted">{isSum ? <>= <span className="num">{formatINR(amount!)}</span></> : amountText && amount === null ? <span className="text-owe">Numbers only, e.g. 1250 or 450+120</span> : null}</div>

      {/* Description + receipt */}
      <div className="mt-4 flex gap-3">
        <div className="flex-1">
          <label htmlFor="desc" className="label">What for</label>
          <input
            id="desc"
            className="field"
            value={description}
            maxLength={80}
            placeholder="Dinner, cab to airport…"
            onChange={(e) => {
              setDescription(e.target.value);
              if (!catTouched) setCategory(GUESS.find(([re]) => re.test(e.target.value))?.[1] ?? "other");
            }}
          />
        </div>
        <div>
          <span className="label">Receipt</span>
          {preview ? (
            <div className="relative size-[3.25rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Receipt" className="size-full rounded-[16px] object-cover ring-1 ring-line" />
              {uploading ? (
                <span className="absolute inset-0 grid place-items-center rounded-[16px] bg-black/40"><Loader2 className="size-5 animate-spin text-white" /></span>
              ) : (
                <button type="button" aria-label="Remove photo" onClick={() => { setPreview(""); setReceiptUrl(""); }} className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-ink text-paper">
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              <button type="button" onClick={() => setPickOpen((o) => !o)} aria-expanded={pickOpen} aria-haspopup="menu" className="grid size-[3.25rem] place-items-center rounded-[16px] bg-brand-soft text-brand hover:bg-brand hover:text-on-brand" aria-label="Add a photo of the receipt">
                <Camera className="size-5" strokeWidth={1.75} />
              </button>
              {pickOpen ? (
                <div role="menu" className="grow absolute right-0 top-[calc(100%+0.5rem)] z-30 w-48 overflow-hidden rounded-[18px] bg-card p-1.5 shadow-[var(--shadow-lift)] ring-1 ring-line">
                  <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[0.95rem] font-medium hover:bg-brand-soft" onClick={() => { setPickOpen(false); camRef.current?.click(); }}>
                    <Camera className="size-[18px] text-brand" /> Take photo
                  </button>
                  <button type="button" role="menuitem" className="flex w-full items-center gap-2.5 rounded-[12px] px-3 py-2.5 text-left text-[0.95rem] font-medium hover:bg-brand-soft" onClick={() => { setPickOpen(false); fileRef.current?.click(); }}>
                    <ImageIcon className="size-[18px] text-brand" /> From gallery
                  </button>
                </div>
              ) : null}
            </div>
          )}
          {/* capture opens the camera straight away on phones; the other input opens the photo picker. */}
          <input ref={camRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </div>

      <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {CATS.map(([k, label]) => (
          <button type="button" key={k} className="chip shrink-0" aria-pressed={category === k} onClick={() => { setCategory(k); setCatTouched(true); }}>
            <CategoryIcon category={k} className="size-4" /> {label}
          </button>
        ))}
      </div>

      {/* Paid by */}
      <fieldset className="mt-7">
        <legend className="label">Paid by</legend>
        <div role="radiogroup" aria-label="Paid by" className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 pt-1 [scrollbar-width:none]">
          {people.filter((m) => !m.removed || m.id === paidBy).map((m) => (
            <Bubble key={m.id} member={m} on={paidBy === m.id} role="radio" size={48} onClick={() => setPaidBy(m.id)} />
          ))}
        </div>
      </fieldset>

      {/* Split */}
      <fieldset className="mt-7">
        <div className="flex items-center justify-between gap-3">
          <legend className="label mb-0">{tracker ? "Who was there" : "Split"}</legend>
          {tracker ? null : <div role="tablist" aria-label="Split mode" className="seg">
            {(["equal", "exact", "shares"] as const).map((m) => (
              <button
                type="button"
                role="tab"
                key={m}
                aria-selected={mode === m}
                onClick={() => {
                  if (m === mode) return;
                  // Carry "who's in" across modes so nobody silently reappears or drops out.
                  const inNow =
                    mode === "equal" ? [...included]
                    : mode === "shares" ? people.filter((p) => (shares[p.id] ?? 0) > 0).map((p) => p.id)
                    : people.filter((p) => !!parseAmount(exact[p.id] || "0")).map((p) => p.id);
                  const keepLocked = (id: string) => people.find((p) => p.id === id)?.removed;
                  if (m === "equal") setIncluded(new Set(inNow));
                  if (m === "shares") {
                    setShares(Object.fromEntries(people.map((p) => [p.id, keepLocked(p.id) ? (shares[p.id] ?? 0) : inNow.includes(p.id) ? Math.max(1, mode === "shares" ? (shares[p.id] ?? 1) : 1) : 0])));
                  }
                  if (m === "exact" && amount && inNow.length) {
                    // Seed with an equal split of the same people so they only adjust what differs.
                    const seed = computeSplits(amount, "equal", inNow.map((memberId) => ({ memberId })));
                    setExact(Object.fromEntries(seed.map((s) => [s.memberId, paiseToInput(s.amount)])));
                  }
                  setMode(m);
                }}
              >
                {m === "equal" ? "Equally" : m === "exact" ? "Amounts" : "Shares"}
              </button>
            ))}
          </div>}
        </div>

        {mode === "equal" ? (
          <ul className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-5">
            {people.map((m) => {
              const share = preview_.map.get(m.id);
              const on = included.has(m.id);
              return (
                <li key={m.id} className="flex justify-center">
                  <Bubble
                    member={m}
                    on={on}
                    role="checkbox"
                    disabled={m.removed}
                    sub={m.removed ? "left" : !on ? (tracker ? "not there" : "out") : share ? formatINR(share) : tracker ? "there" : "in"}
                    onClick={() => {
                      const n = new Set(included);
                      if (n.has(m.id)) n.delete(m.id); else n.add(m.id);
                      setIncluded(n);
                    }}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <ul className="card mt-4 divide-y divide-line px-4">
          {people.map((m) => {
            const share = preview_.map.get(m.id);
            const on = mode === "shares" ? (shares[m.id] ?? 0) > 0 : !!parseAmount(exact[m.id] || "0");
            return (
              <li key={m.id} className="flex min-h-16 items-center gap-3 py-2.5">
                <div className="flex flex-1 items-center gap-3">
                  <Avatar name={m.name} color={m.color} picture={m.picture} size={40} dim={m.removed} />
                  <span className={`flex-1 font-medium ${on ? "" : "text-muted"}`}>{m.isMe ? "You" : m.name}{m.removed ? " (left, locked)" : ""}</span>
                </div>

                {mode === "exact" ? (
                  <div className="flex items-center gap-1">
                    <span className="text-muted">₹</span>
                    <input
                      aria-label={`Amount for ${m.name}`}
                      inputMode="decimal"
                      className="field num h-10 w-28 text-right"
                      value={exact[m.id] ?? ""}
                      placeholder="0"
                      onChange={(e) => setExact({ ...exact, [m.id]: e.target.value.replace(/[^\d.]/g, "") })}
                      readOnly={m.removed}
                    />
                  </div>
                ) : mode === "shares" ? (
                  <div className="flex items-center gap-2">
                    <span className="num w-20 text-right text-sm text-muted">{share ? formatINR(share) : ""}</span>
                    <div className="flex items-center rounded-full bg-brand-soft text-brand">
                      <button type="button" disabled={m.removed} aria-label={`Fewer shares for ${m.name}`} className="grid size-9 place-items-center disabled:opacity-40" onClick={() => setShares({ ...shares, [m.id]: Math.max(0, (shares[m.id] ?? 0) - 1) })}><Minus className="size-4" /></button>
                      <span className="num w-6 text-center font-bold">{shares[m.id] ?? 0}</span>
                      <button type="button" disabled={m.removed} aria-label={`More shares for ${m.name}`} className="grid size-9 place-items-center disabled:opacity-40" onClick={() => setShares({ ...shares, [m.id]: Math.min(99, (shares[m.id] ?? 0) + 1) })}><Plus className="size-4" /></button>
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        )}
        {mode === "exact" && amount ? (
          <p className={`mt-3 text-sm font-semibold ${exactAssigned === amount ? "text-owed" : "text-owe"}`}>
            {exactAssigned === amount ? "All assigned." : exactAssigned < amount ? `${formatINR(amount - exactAssigned)} left to assign` : `${formatINR(exactAssigned - amount)} over the total`}
          </p>
        ) : mode === "equal" && amount && included.size > 0 ? (
          <p className="mt-3 text-center text-sm text-muted">{included.size} {included.size === 1 ? "person" : "people"} {tracker ? "there" : "in"} · tap a face to leave them out</p>
        ) : null}
      </fieldset>

      {/* More */}
      <div className="mt-6">
        <button type="button" onClick={() => setMoreOpen(!moreOpen)} className="flex items-center gap-1 text-sm font-medium text-muted" aria-expanded={moreOpen}>
          Date{note ? ", note" : " and note"} · <span className="text-ink-2">{date === today() ? "today" : date}</span>
          <ChevronDown className={`size-4 transition-transform ${moreOpen ? "rotate-180" : ""}`} />
        </button>
        {moreOpen ? (
          <div className="mt-3 space-y-4">
            <div>
              <label htmlFor="date" className="label">Date</label>
              <input id="date" type="date" className="field" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label htmlFor="note" className="label">Note</label>
              <textarea id="note" rows={2} className="field" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything others should know" />
            </div>
          </div>
        ) : null}
      </div>

      <ErrorText>{error}</ErrorText>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-paper via-paper/95 to-paper/0 pb-[max(env(safe-area-inset-bottom),0.9rem)] pt-6">
        <div className="mx-auto max-w-xl px-5">
          <button type="submit" className="btn btn-ink h-14 w-full text-[1.05rem]" disabled={pending || uploading}>
            {pending ? "Saving…" : uploading ? "Uploading photo…" : initial ? "Save changes" : amount ? `Add ${formatINR(amount)}` : tracker ? "Add spend" : "Add expense"}
          </button>
        </div>
      </div>
    </form>
  );
}

/** A tappable face: blue ring and check badge when on, dimmed when off. */
function Bubble({ member: m, on, onClick, role, disabled, sub, size = 56 }: { member: ClientMember; on: boolean; onClick: () => void; role: "radio" | "checkbox"; disabled?: boolean; sub?: string; size?: number }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={on}
      aria-label={m.isMe ? "You" : m.name}
      disabled={disabled}
      onClick={onClick}
      className="group flex shrink-0 flex-col items-center gap-1.5 disabled:cursor-not-allowed"
      style={{ width: size + 20 }}
    >
      <span className={`relative rounded-full p-[3px] transition-[box-shadow,transform,opacity] duration-200 group-active:scale-95 ${on ? "shadow-[0_0_0_3px_var(--color-brand)]" : disabled ? "opacity-40" : "shadow-[0_0_0_1.5px_var(--color-line-2)] group-hover:shadow-[0_0_0_2px_var(--color-brand)]"}`}>
        <Avatar name={m.name} color={m.color} picture={m.picture} size={size} />
        {on ? (
          <span className="pop absolute -bottom-0.5 -right-0.5 grid size-6 place-items-center rounded-full bg-brand text-on-brand ring-[3px] ring-paper">
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
        ) : null}
      </span>
      <span className={`max-w-full truncate text-[0.82rem] font-semibold ${on ? "text-ink" : "text-muted"}`}>{m.isMe ? "You" : m.name.split(" ")[0]}</span>
      {sub !== undefined ? <span className={`num -mt-1 text-[0.75rem] ${on ? "font-semibold text-brand" : "text-muted"}`}>{sub}</span> : null}
    </button>
  );
}
