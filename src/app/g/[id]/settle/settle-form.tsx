"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ArrowRight, Check, Copy, Smartphone } from "lucide-react";
import { recordSettlement } from "@/app/actions/expenses";
import { formatINR, paiseToInput } from "@/lib/money";
import { Avatar, ErrorText } from "@/components/ui";
import type { ClientMember } from "@/lib/groups";

export type PayLine = { label: string; sub?: string; amount: number; href?: string };

type PayProps = {
  groupId: string; groupName: string; meId: string;
  from: ClientMember; to: ClientMember;
  /** The payee's UPI ID, if they added one. */
  upi?: string;
  /** Every bill that makes up the total, with what's still owed on it. */
  lines: PayLine[];
  total: number;
  /** Paying for one bill only: the payment is tied to it. */
  billId?: string;
  back: string;
};

/** Remounts after each save so a kept-alive page never reuses the last payment's idempotency key. */
export function PayForm(props: PayProps) {
  const [round, setRound] = useState(0);
  return <PayFormInner key={round} {...props} onSaved={() => setRound((r) => r + 1)} />;
}

function PayFormInner({ groupId, groupName, meId, from, to, upi, lines, total, billId, back, onSaved }: PayProps & { onSaved: () => void }) {
  const router = useRouter();
  const [clientId] = useState(() => crypto.randomUUID());
  const [method, setMethod] = useState<"upi" | "cash" | "other">("upi");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [launched, setLaunched] = useState(false);
  const [qrFor, setQrFor] = useState<{ uri: string; img: string }>({ uri: "", img: "" });
  const [copied, setCopied] = useState(false);
  const iPay = from.id === meId;
  const iGet = to.id === meId;
  const fromName = iPay ? "You" : from.name;
  const toName = iGet ? "you" : to.name;

  const upiUri = useMemo(() => {
    if (!upi || !total) return "";
    const p = new URLSearchParams({ pa: upi, pn: to.name, am: (total / 100).toFixed(2), cu: "INR", tn: `Tab: ${groupName}`.slice(0, 40) });
    return `upi://pay?${p.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`;
  }, [upi, total, to.name, groupName]);

  useEffect(() => {
    if (!upiUri) return;
    QRCode.toDataURL(upiUri, { margin: 1, width: 360, color: { dark: "#1b1915", light: "#fbf9f4" } })
      .then((img) => setQrFor({ uri: upiUri, img }))
      .catch(() => {});
  }, [upiUri]);
  const qr = qrFor.uri === upiUri ? qrFor.img : "";

  function save() {
    setError(undefined);
    start(async () => {
      const r = await recordSettlement(groupId, { clientId, from: from.id, to: to.id, amount: paiseToInput(total), method, ...(billId ? { expenseId: billId } : {}) });
      if (r.error) return setError(r.error);
      onSaved();
      router.push(back);
      router.refresh();
    });
  }

  return (
    <div className="mt-4 pb-28">
      <section className="flex flex-col items-center text-center">
        <div className="flex items-center gap-3">
          <Avatar name={from.name} color={from.color} picture={from.picture} size={56} />
          <ArrowRight className="size-5 text-muted" aria-label="pays" />
          <Avatar name={to.name} color={to.color} picture={to.picture} size={56} />
        </div>
        <p className="mt-3 text-ink-2">
          <strong className="font-semibold text-ink">{fromName}</strong> {iPay ? "pay" : "pays"} <strong className="font-semibold text-ink">{toName}</strong>
        </p>
        <p className={`display num mt-1 text-[2.6rem] leading-none ${iPay ? "text-owe" : iGet ? "text-owed" : "text-ink"}`}>{formatINR(total)}</p>
      </section>

      <section className="card mt-6 overflow-hidden" aria-labelledby="bd-h">
        <h2 id="bd-h" className="flex items-baseline justify-between px-5 pt-4 text-[0.8rem] font-semibold text-muted">
          <span>Bill</span><span>{iPay ? "Your share" : "Share"}</span>
        </h2>
        <ul className="mt-1">
          {lines.map((l, i) => (
            <li key={i} className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0">
              <div className="min-w-0 flex-1">
                {l.href ? <a href={l.href} className="block truncate font-medium text-ink hover:text-brand">{l.label}</a> : <span className="block truncate font-medium text-ink">{l.label}</span>}
                {l.sub ? <span className="text-[0.8rem] text-muted">{l.sub}</span> : null}
              </div>
              <span className="num shrink-0 font-semibold">{formatINR(l.amount)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between bg-brand-soft px-5 py-4">
          <span className="font-semibold text-ink">Total to pay {iGet ? "you" : to.name.split(" ")[0]}</span>
          <span className="display num text-[1.35rem]">{formatINR(total)}</span>
        </div>
      </section>

      {iPay ? (
        upi ? (
          <section className="card mt-4 p-5">
            <a href={upiUri} onClick={() => { setLaunched(true); setMethod("upi"); }} className="btn btn-ink w-full">
              <Smartphone className="size-5" /> Pay {formatINR(total)} with a UPI app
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
                  onClick={async () => { await navigator.clipboard.writeText(upi); setCopied(true); setTimeout(() => setCopied(false), 1600); }}
                >
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />} <span className="num">{upi}</span>
                </button>
              </div>
            </div>
          </section>
        ) : (
          <p className="mt-4 text-sm text-muted">{to.name} hasn&apos;t added a UPI ID yet. Pay them any way you like, then record it here.</p>
        )
      ) : (
        <p className="mt-4 text-sm text-muted">Got the money from {from.name}? Record it so their bills show as paid.</p>
      )}

      <fieldset className="mt-6">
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
            {pending ? "Saving…" : launched ? "Payment done? Record it" : `Record ${formatINR(total)} payment`}
          </button>
        </div>
      </div>
    </div>
  );
}
