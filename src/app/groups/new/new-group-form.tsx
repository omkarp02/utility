"use client";
import { useActionState, useState } from "react";
import { PeoplePicker, type PickContact } from "@/components/people-picker";
import { Check, Split, Trophy } from "lucide-react";
import { createGroup } from "@/app/actions/groups";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";

const IDEAS = ["Goa trip", "Flat 402", "Office lunch", "Weekend in Munnar"];
const KINDS = [
  { value: "split", title: "Split bills", blurb: "Share costs and see who owes whom.", Icon: Split },
  { value: "track", title: "Spend tracker", blurb: "Just log who paid what and rank the spenders. No paying back.", Icon: Trophy },
] as const;

export function NewGroupForm({ contacts }: { contacts: PickContact[] }) {
  const [state, action] = useActionState(createGroup, undefined);
  const [name, setName] = useState("");
  const [count, setCount] = useState(0);
  const [kind, setKind] = useState<"split" | "track">("split");

  return (
    <form action={action} className="mt-4 space-y-8">
      <fieldset>
        <legend className="label">What&apos;s it for?</legend>
        <div className="grid grid-cols-2 gap-3">
          {KINDS.map((k) => (
            <label key={k.value} className={`card relative flex cursor-pointer flex-col gap-2 p-4 transition-shadow ${kind === k.value ? "shadow-[0_0_0_2.5px_var(--color-brand),var(--shadow-card)]" : ""}`}>
              <input type="radio" name="kind" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} className="sr-only" />
              <span className={`grid size-11 place-items-center rounded-full ${kind === k.value ? "bg-brand text-on-brand" : "bg-brand-soft text-brand"}`}><k.Icon className="size-5" strokeWidth={2} /></span>
              <span className="font-semibold leading-tight">{k.title}</span>
              <span className="text-[0.8rem] leading-snug text-muted">{k.blurb}</span>
              {kind === k.value ? <Check className="absolute right-3 top-3 size-5 text-brand" strokeWidth={2.5} aria-hidden /> : null}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} placeholder="Goa trip" autoFocus required />
        <div className="mt-3 flex flex-wrap gap-2">
          {IDEAS.map((i) => (
            <button type="button" key={i} className="chip" onClick={() => setName(i)}>{i}</button>
          ))}
        </div>
      </div>

      <section aria-labelledby="who-h">
        <h2 id="who-h" className="display text-[1.25rem]">Who&apos;s in? <span className="text-[0.95rem] font-normal text-muted">(optional)</span></h2>
        <p className="mb-4 mt-1 text-sm text-muted">You can also share an invite link after creating the group.</p>
        <PeoplePicker contacts={contacts} onChange={setCount} />
      </section>

      <ErrorText>{state?.error}</ErrorText>
      <Submit pendingText="Creating…">{count ? `Create group with ${count + 1} people` : "Create group"}</Submit>
    </form>
  );
}
