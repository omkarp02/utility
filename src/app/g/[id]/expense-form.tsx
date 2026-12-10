"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { upload } from "@vercel/blob/client";
import { Camera, X, Minus, Plus, ChevronDown, Loader2 } from "lucide-react";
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

export function ExpenseForm({
  groupId,
  members,
  meId,
  lastSplit,
  initial,
}: {
  groupId: string;
  members: ClientMember[];
  meId: string;
  lastSplit?: { mode: SplitMode; memberIds: string[] };
  initial?: ExpenseInitial;
}) {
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
  const [mode, setMode] = useState<SplitMode>(initial?.mode ?? lastSplit?.mode ?? "equal");

  const defaultIncluded = initial
    ? initial.splits.map((s) => s.memberId)
    : (lastSplit?.memberIds.filter((m) => activeIds.includes(m)) ?? activeIds);
  const [included, setIncluded] = useState<Set<string>>(new Set(defaultIncluded.length ? defaultIncluded : activeIds));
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
      router.push(initial ? `/g/${groupId}/e/${initial.expenseId}` : `/g/${groupId}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="mt-2">
      {/* Amount */}
      <label htmlFor="amount" className="sr-only">Amount</label>
      <div className="flex items-baseline gap-1 border-b-2 border-ink pb-2">
        <span className="text-[2.5rem] font-light text-muted">₹</span>
        <input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          autoFocus={!initial}
          value={amountText}
          onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,+ ]/g, ""))}
          placeholder="0"
          className="num w-full bg-transparent text-[3rem] font-semibold tracking-tight outline-none placeholder:text-line-2"
        />
      </div>
      <div className="mt-1 h-5 text-sm text-muted">{isSum ? <>= <span className="num">{formatINR(amount!)}</span></> : amountText && amount === null ? <span className="text-owe">Numbers only, e.g. 1250 or 450+120</span> : null}</div>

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
          <span className="label">Bill</span>
          {preview ? (
            <div className="relative size-[3.25rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Receipt" className="size-full rounded-[14px] object-cover ring-1 ring-line" />
              {uploading ? (
                <span className="absolute inset-0 grid place-items-center rounded-[14px] bg-black/40"><Loader2 className="size-5 animate-spin text-white" /></span>
              ) : (
                <button type="button" aria-label="Remove photo" onClick={() => { setPreview(""); setReceiptUrl(""); }} className="absolute -right-2 -top-2 grid size-6 place-items-center rounded-full bg-ink text-paper">
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          ) : (
            <button type="button" onClick={() => fileRef.current?.click()} className="grid size-[3.25rem] place-items-center rounded-[14px] bg-card ring-[1.5px] ring-line hover:ring-ink" aria-label="Add a photo of the bill">
              <Camera className="size-5" strokeWidth={1.75} />
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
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
        <div className="flex flex-wrap gap-2">
          {people.filter((m) => !m.removed || m.id === paidBy).map((m) => (
            <button type="button" key={m.id} className="chip" aria-pressed={paidBy === m.id} onClick={() => setPaidBy(m.id)}>
              {m.isMe ? "You" : m.name}
            </button>
          ))}
        </div>
      </fieldset>

      {/* Split */}
      <fieldset className="mt-7">
        <div className="flex items-end justify-between">
          <legend className="label mb-0">Split</legend>
          <div role="tablist" aria-label="Split mode" className="flex rounded-full bg-card p-1 ring-1 ring-line">
            {(["equal", "exact", "shares"] as const).map((m) => (
              <button
                type="button"
                role="tab"
                key={m}
                aria-selected={mode === m}
                onClick={() => {
                  if (m === "exact" && amount && Object.keys(exact).length === 0) {
                    // Seed with the current equal split so people only adjust what differs.
                    const seed = computeSplits(amount, "equal", people.filter((p) => included.has(p.id)).map((p) => ({ memberId: p.id })));
                    setExact(Object.fromEntries(seed.map((s) => [s.memberId, paiseToInput(s.amount)])));
                  }
                  setMode(m);
                }}
                className={`h-8 rounded-full px-3 text-sm font-medium transition-colors ${mode === m ? "bg-ink text-paper" : "text-ink-2"}`}
              >
                {m === "equal" ? "Equally" : m === "exact" ? "Amounts" : "Shares"}
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-3 rule">
          {people.map((m) => {
            const share = preview_.map.get(m.id);
            const on = mode === "equal" ? included.has(m.id) : mode === "shares" ? (shares[m.id] ?? 0) > 0 : !!parseAmount(exact[m.id] || "0");
            return (
              <li key={m.id} className="flex min-h-14 items-center gap-3 border-b border-line py-2">
                {mode === "equal" ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={m.removed && !on}
                    onClick={() => {
                      const n = new Set(included);
                      if (n.has(m.id)) n.delete(m.id); else n.add(m.id);
                      setIncluded(n);
                    }}
                    className="flex flex-1 items-center gap-3 text-left"
                  >
                    <span className={`grid size-5 place-items-center rounded-md border-[1.5px] ${on ? "border-ink bg-ink text-paper" : "border-line-2"}`}>
                      {on ? <svg viewBox="0 0 12 12" className="size-3" aria-hidden><path d="M2.5 6.2 5 8.5l4.5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
                    </span>
                    <Avatar name={m.name} color={m.color} size={28} dim={m.removed} />
                    <span className={`flex-1 ${on ? "" : "text-muted"}`}>{m.isMe ? "You" : m.name}{m.removed ? " (left)" : ""}</span>
                  </button>
                ) : (
                  <div className="flex flex-1 items-center gap-3">
                    <Avatar name={m.name} color={m.color} size={28} dim={m.removed} />
                    <span className={`flex-1 ${on ? "" : "text-muted"}`}>{m.isMe ? "You" : m.name}{m.removed ? " (left)" : ""}</span>
                  </div>
                )}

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
                    />
                  </div>
                ) : mode === "shares" ? (
                  <div className="flex items-center gap-2">
                    <span className="num w-20 text-right text-sm text-muted">{share ? formatINR(share) : ""}</span>
                    <div className="flex items-center rounded-full ring-1 ring-line-2">
                      <button type="button" aria-label={`Fewer shares for ${m.name}`} className="grid size-9 place-items-center" onClick={() => setShares({ ...shares, [m.id]: Math.max(0, (shares[m.id] ?? 0) - 1) })}><Minus className="size-4" /></button>
                      <span className="num w-6 text-center font-medium">{shares[m.id] ?? 0}</span>
                      <button type="button" aria-label={`More shares for ${m.name}`} className="grid size-9 place-items-center" onClick={() => setShares({ ...shares, [m.id]: Math.min(99, (shares[m.id] ?? 0) + 1) })}><Plus className="size-4" /></button>
                    </div>
                  </div>
                ) : (
                  <span className="num text-right font-medium">{share ? formatINR(share) : <span className="text-faint">—</span>}</span>
                )}
              </li>
            );
          })}
        </ul>
        {mode === "exact" && amount ? (
          <p className={`mt-2 text-sm ${exactAssigned === amount ? "text-owed" : "text-owe"}`}>
            {exactAssigned === amount ? "All assigned." : exactAssigned < amount ? `${formatINR(amount - exactAssigned)} left to assign` : `${formatINR(exactAssigned - amount)} over the total`}
          </p>
        ) : mode === "equal" && amount && included.size > 0 ? (
          <p className="mt-2 text-sm text-muted">{included.size} {included.size === 1 ? "person" : "people"}, about {formatINR(Math.floor(amount / included.size))} each</p>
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

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3">
        <div className="mx-auto max-w-xl px-5">
          <button type="submit" className="btn btn-ink w-full" disabled={pending || uploading}>
            {pending ? "Saving…" : uploading ? "Uploading photo…" : initial ? "Save changes" : amount ? `Add ${formatINR(amount)}` : "Add expense"}
          </button>
        </div>
      </div>
    </form>
  );
}
