"use client";
import { useActionState, useRef, useState } from "react";
import { X } from "lucide-react";
import { createGroup } from "@/app/actions/groups";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";

const IDEAS = ["Goa trip", "Flat 402", "Office lunch", "Weekend in Munnar"];

export function NewGroupForm({ me }: { me: string }) {
  const [state, action] = useActionState(createGroup, undefined);
  const [name, setName] = useState("");
  const [people, setPeople] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const draftRef = useRef<HTMLInputElement>(null);

  function addPerson() {
    const n = draft.trim();
    if (!n) return;
    if (!people.some((p) => p.toLowerCase() === n.toLowerCase())) setPeople([...people, n]);
    setDraft("");
    draftRef.current?.focus();
  }

  return (
    <form action={action} className="mt-8 space-y-8">
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} placeholder="Goa trip" autoFocus required />
        <div className="mt-3 flex flex-wrap gap-2">
          {IDEAS.map((i) => (
            <button type="button" key={i} className="chip" onClick={() => setName(i)}>{i}</button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="person" className="label">Who&apos;s in? <span className="font-normal">(optional)</span></label>
        <p className="mb-3 text-sm text-muted">
          Add names now so you can split bills before they join. When they open your invite link they pick their name.
        </p>
        <ul className="mb-3 flex flex-wrap gap-2">
          <li className="chip" data-on="true">{me} (you)</li>
          {people.map((p) => (
            <li key={p} className="chip pr-1.5">
              <input type="hidden" name="person" value={p} />
              {p}
              <button type="button" aria-label={`Remove ${p}`} className="grid size-6 place-items-center rounded-full hover:bg-line" onClick={() => setPeople(people.filter((x) => x !== p))}>
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            id="person"
            ref={draftRef}
            className="field"
            value={draft}
            maxLength={40}
            placeholder="Friend's name"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addPerson();
              }
            }}
          />
          <button type="button" className="btn btn-ghost shrink-0" onClick={addPerson} disabled={!draft.trim()}>Add</button>
        </div>
      </div>

      <ErrorText>{state?.error}</ErrorText>
      <Submit pendingText="Creating…">Create group</Submit>
    </form>
  );
}
