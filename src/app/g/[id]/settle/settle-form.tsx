"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ArrowDown, ArrowRight, Check, Copy, Smartphone } from "lucide-react";
import { recordSettlement } from "@/app/actions/expenses";
import { formatINR, paiseToInput, parseAmount, type Transfer } from "@/lib/money";
import { Avatar, ErrorText } from "@/components/ui";
import type { ClientMember } from "@/lib/groups";

type SettleProps = {
  groupId: string; groupName: string; members: ClientMember[]; meId: string; upi: Record<string, string>;
  suggestions: Transfer[]; initial: { from: string; to: string; amount: string };
  /** Paying for one bill: who pays whom is fixed, and the payment is tied to that bill. */
  bill?: { id: string; description: string };
};

/** Remounts after each save so a kept-alive page never reuses the last payment's idempotency key. */
export function SettleForm(props: SettleProps) {
  const [round, setRound] = useState(0);
  return <SettleFormInner key={round} {...props} onSaved={() => setRound((r) => r + 1)} />;
}

function SettleFormInner({ groupId, groupName, members, meId, upi, suggestions, initial, bill, onSaved }: SettleProps & { onSaved: () => void }) {
  const router = useRouter();
  const [clientId] = useState(() => crypto.randomUUID());
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [amountText, setAmountText] = useState(initial.amount);
  const [method, setMethod] = useState<"upi" | "cash" | "other">("upi");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [launched, setLaunched] = useState(false);
  const [qrFor, setQrFor] = useState<{ uri: string; img: string }>({ uri: "", img: "" });
  const [copied, setCopied] = useState(false);

  const byId = new Map(members.map((m) => [m.id, m]));
  const amount = parseAmount(amountText);
  const payeeUpi = to ? upi[to] : undefined;
  const upiUri = useMemo(() => {
    if (!payeeUpi || !amount) return "";
    const p = new URLSearchParams({ pa: payeeUpi, pn: byId.get(to)?.name ?? "", am: (amount / 100).toFixed(2), cu: "INR", tn: `Tab: ${bill ? bill.description : groupName}`.slice(0, 40) });
    return `upi://pay?${p.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`;
  }, [payeeUpi, amount, to, groupName, bill]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!upiUri) return;
    QRCode.toDataURL(upiUri, { margin: 1, width: 360, color: { dark: "#1b1915", light: "#fbf9f4" } })
      .then((img) => setQrFor({ uri: upiUri, img }))
      .catch(() => {});
  }, [upiUri]);
  const qr = qrFor.uri === upiUri ? qrFor.img : "";

  const sugg = suggestions.filter((t) => !(t.from === from && t.to === to && t.amount === amount));

  function save() {
    setError(undefined);
    if (!from || !to || from === to) return setError("Pick who paid and who received");
    if (!amount) return setError("Enter the amount");
    start(async () => {
      const r = await recordSettlement(groupId, { clientId, from, to, amount: amountText, method, ...(bill ? { expenseId: bill.id } : {}) });
      if (r.error) return setError(r.error);
      onSaved();
      router.push(bill ? `/g/${groupId}/e/${bill.id}` : `/g/${groupId}`);
      router.refresh();
    });
  }

  const person = (value: string, onChange: (v: string) => void, label: string, exclude: string) => (
    <div>
      <span className="label">{label}</span>
      <div className="flex flex-wrap gap-2">
        {members.filter((m) => m.id !== exclude).map((m) => (
          <button type="button" key={m.id} aria-pressed={value === m.id} onClick={() => onChange(m.id)} className="chip">
            <Avatar name={m.name} color={m.color} picture={m.picture} size={20} /> {m.id === meId ? "You" : m.name}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="mt-6">
      {bill ? (
        <section className="card mb-6 flex items-center gap-3 p-4">
          <Avatar name={byId.get(from)?.name ?? "?"} color={byId.get(from)?.color ?? "#888"} picture={byId.get(from)?.picture} size={40} />
          <ArrowRight className="size-5 shrink-0 text-muted" aria-label="pays" />
          <Avatar name={byId.get(to)?.name ?? "?"} color={byId.get(to)?.color ?? "#888"} picture={byId.get(to)?.picture} size={40} />
          <p className="min-w-0 flex-1 text-[0.95rem] leading-snug text-ink-2">
            <strong className="font-semibold text-ink">{from === meId ? "You" : byId.get(from)?.name}</strong> {from === meId ? "pay" : "pays"} <strong className="font-semibold text-ink">{to === meId ? "you" : byId.get(to)?.name}</strong> for <span className="font-medium text-ink">{bill.description}</span>
          </p>
        </section>
      ) : suggestions.length === 0 ? (
        <p className="mb-6 text-ink-2">Everyone is square right now. You can still record a payment below.</p>
      ) : null}

      {!bill && sugg.length > 0 ? (
        <div className="mb-7">
          <span className="label">Quick pick</span>
          <div className="flex flex-wrap gap-2">
            {sugg.slice(0, 6).map((t) => (
              <button type="button" key={t.from + t.to} className="chip" onClick={() => { setFrom(t.from); setTo(t.to); setAmountText(paiseToInput(t.amount)); }}>
                {t.from === meId ? "You" : byId.get(t.from)?.name} <ArrowRight className="size-3.5" aria-label="to" /> {t.to === meId ? "you" : byId.get(t.to)?.name} <span className="num">{formatINR(t.amount)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {bill ? null : (
        <>
          {person(from, (v) => { setFrom(v); if (v === to) setTo(""); }, "Who paid", "")}
          <div className="my-3 flex justify-center text-muted"><ArrowDown className="size-5" /></div>
          {person(to, setTo, "Who received", from)}
        </>
      )}

      <div className="mt-6">
        <label htmlFor="amt" className="label">Amount</label>
        <div className="card flex items-baseline gap-1 px-5 py-3 focus-within:shadow-[0_0_0_2px_var(--color-brand)]">
          <span className="display text-[2rem] text-muted">₹</span>
          <input id="amt" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" className="display num w-full bg-transparent text-[2.6rem] outline-none" />
        </div>
      </div>



      {from === meId && to && amount ? (
        payeeUpi ? (
          <section className="card mt-8 p-5">
            <a href={upiUri} onClick={() => { setLaunched(true); setMethod("upi"); }} className="btn btn-ink w-full">
              <Smartphone className="size-5" /> Pay {formatINR(amount)} with a UPI app
            </a>
            <div className="mt-5 flex items-center gap-4">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr} alt="UPI QR code" className="size-28 rounded-lg" />
              ) : null}
              <div className="text-sm text-ink-2">
                <p>On a laptop? Scan this with any UPI app.</p>
                <button
                  type="button"
                  className="mt-2 inline-flex items-center gap-1.5 font-medium text-ink"
                  onClick={async () => { await navigator.clipboard.writeText(payeeUpi); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                >
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />} <span className="num">{payeeUpi}</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <p className="mt-6 text-sm text-muted">{byId.get(to)?.name} hasn&apos;t added a UPI ID yet. Pay them any way you like, then record it here.</p>
        )
      ) : null}

      <fieldset className="mt-8">
        <legend className="label">How was it paid</legend>
        <div className="flex gap-2">
          {(["upi", "cash", "other"] as const).map((m) => (
            <button type="button" key={m} className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>
              {m === "upi" ? "UPI" : m === "cash" ? "Cash" : "Other"}
            </button>
          ))}
        </div>
      </fieldset>

      <ErrorText>{error}</ErrorText>
      <div className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-paper via-paper/95 to-paper/0 pb-[max(env(safe-area-inset-bottom),0.9rem)] pt-6">
        <div className="mx-auto max-w-xl px-5">
          <button type="button" onClick={save} disabled={pending} className="btn btn-ink h-14 w-full text-[1.05rem]">
            {pending ? "Saving…" : launched ? "Payment done? Record it" : amount ? `Record ${formatINR(amount)} payment` : "Record payment"}
          </button>
        </div>
      </div>
    </div>
  );
}
