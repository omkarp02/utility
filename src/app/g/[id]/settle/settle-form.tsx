"use client";
import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { Check, Copy, Smartphone } from "lucide-react";
import { recordSettlement } from "@/app/actions/expenses";
import { formatINR, paiseToInput, parseAmount } from "@/lib/money";
import { ErrorText } from "@/components/ui";

type Props = {
  groupId: string; groupName: string;
  /** Who pays and who receives. One of them is you. */
  from: { id: string; name: string }; to: { id: string; name: string };
  iPay: boolean;
  /** The payee's UPI ID, when you're paying and they added one. */
  upi?: string;
  due: number;
};

/** Remounts after each save so a kept-alive page never reuses the last payment's idempotency key. */
export function RecordForm(props: Props) {
  const [round, setRound] = useState(0);
  return <Inner key={round} {...props} onSaved={() => setRound((r) => r + 1)} />;
}

function Inner({ groupId, groupName, from, to, iPay, upi, due, onSaved }: Props & { onSaved: () => void }) {
  const router = useRouter();
  const [clientId] = useState(() => crypto.randomUUID());
  const [amountText, setAmountText] = useState(paiseToInput(due));
  const [method, setMethod] = useState<"upi" | "cash" | "other">("upi");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const [launched, setLaunched] = useState(false);
  const [qrFor, setQrFor] = useState<{ uri: string; img: string }>({ uri: "", img: "" });
  const [copied, setCopied] = useState(false);
  const amount = parseAmount(amountText);
  const tooMuch = !!amount && amount > due;

  const upiUri = useMemo(() => {
    if (!iPay || !upi || !amount || tooMuch) return "";
    const p = new URLSearchParams({ pa: upi, pn: to.name, am: (amount / 100).toFixed(2), cu: "INR", tn: `Tab: ${groupName}`.slice(0, 40) });
    return `upi://pay?${p.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`;
  }, [iPay, upi, amount, tooMuch, to.name, groupName]);

  useEffect(() => {
    if (!upiUri) return;
    QRCode.toDataURL(upiUri, { margin: 1, width: 360, color: { dark: "#1b1915", light: "#fbf9f4" } })
      .then((img) => setQrFor({ uri: upiUri, img }))
      .catch(() => {});
  }, [upiUri]);
  const qr = qrFor.uri === upiUri ? qrFor.img : "";

  function save() {
    setError(undefined);
    if (!amount) return setError("Enter the amount");
    if (tooMuch) return setError(`That's more than the ${formatINR(due)} due`);
    start(async () => {
      const r = await recordSettlement(groupId, { clientId, from: from.id, to: to.id, amount: amountText, method });
      if (r.error) return setError(r.error);
      onSaved();
      router.refresh();
    });
  }

  return (
    <section className="mt-8 pb-28" aria-labelledby="rec-h">
      <h2 id="rec-h" className="display text-[1.25rem]">{iPay ? `Pay ${to.name.split(" ")[0]}` : `Got money from ${from.name.split(" ")[0]}?`}</h2>
      <p className="mt-1 text-sm text-muted">Paying part of it is fine. The rest stays here until it&apos;s settled.</p>

      <label htmlFor="amt" className="label mt-4">Amount</label>
      <div className="card flex items-baseline gap-1 px-5 py-3 focus-within:shadow-[0_0_0_2px_var(--color-brand)]">
        <span className="display text-[2rem] text-muted">₹</span>
        <input id="amt" inputMode="decimal" value={amountText} onChange={(e) => setAmountText(e.target.value.replace(/[^\d.,]/g, ""))} placeholder="0" className="display num w-full bg-transparent text-[2.4rem] outline-none" />
      </div>
      {tooMuch ? <p className="mt-2 text-sm font-medium text-owe">Only {formatINR(due)} is due.</p> : null}

      {iPay ? (
        upi ? (
          upiUri ? (
            <div className="card mt-4 p-5">
              <a href={upiUri} onClick={() => { setLaunched(true); setMethod("upi"); }} className="btn btn-ink w-full">
                <Smartphone className="size-5" /> Pay {formatINR(amount!)} with a UPI app
              </a>
              <div className="mt-5 flex items-center gap-4">
                {qr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={qr} alt="UPI QR code" className="size-28 rounded-lg" />
                ) : null}
                <div className="text-sm text-ink-2">
                  <p>On a laptop? Scan this with any UPI app.</p>
                  <button type="button" className="mt-2 inline-flex items-center gap-1.5 font-medium text-ink" onClick={async () => { await navigator.clipboard.writeText(upi); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />} <span className="num">{upi}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null
        ) : (
          <p className="mt-4 text-sm text-muted">{to.name} hasn&apos;t added a UPI ID yet. Pay them any way you like, then record it here.</p>
        )
      ) : null}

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
          <button type="button" onClick={save} disabled={pending || tooMuch} className="btn btn-ink h-14 w-full text-[1.05rem]">
            {pending ? "Saving…" : iPay ? (launched ? "Payment done? Record it" : `Record ${amount ? formatINR(amount) : ""} payment`) : `Mark ${amount ? formatINR(amount) : ""} as received`}
          </button>
        </div>
      </div>
    </section>
  );
}
