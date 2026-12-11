"use client";
import { useState } from "react";
import { Check, Mail, Search, X } from "lucide-react";
import { Avatar } from "./ui";

export type PickContact = { userId: string; name: string; color: string; picture?: string; emailHint?: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Pick people you already share a group with, or add anyone by their Google email.
 * Emits hidden `contact` and `email` fields for the surrounding form.
 */
export function PeoplePicker({ contacts, onChange }: { contacts: PickContact[]; onChange?: (count: number) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [emails, setEmails] = useState<string[]>([]);
  const [draft, setDraft] = useState("");
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [bad, setBad] = useState(false);

  const report = (p: string[], e: string[]) => onChange?.(p.length + e.length);
  const toggle = (id: string) => {
    const next = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    setPicked(next);
    report(next, emails);
  };
  const addEmail = () => {
    const e = draft.trim().toLowerCase();
    if (!e) return;
    if (!EMAIL.test(e)) { setBad(true); return; }
    const next = emails.includes(e) ? emails : [...emails, e];
    setEmails(next);
    setDraft("");
    setBad(false);
    report(picked, next);
  };

  const filtered = q ? contacts.filter((c) => c.name.toLowerCase().includes(q.toLowerCase())) : contacts;
  const shown = all || q ? filtered : filtered.slice(0, 6);

  return (
    <div className="space-y-6">
      {picked.map((id) => <input key={id} type="hidden" name="contact" value={id} />)}
      {emails.map((e) => <input key={e} type="hidden" name="email" value={e} />)}

      {contacts.length ? (
        <fieldset>
          <legend className="label">From your other groups</legend>
          {contacts.length > 6 ? (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <input className="field pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search names" aria-label="Search people" />
            </div>
          ) : null}
          <ul className="card divide-y divide-line px-2">
            {shown.map((c) => {
              const on = picked.includes(c.userId);
              return (
                <li key={c.userId}>
                  <button type="button" aria-pressed={on} onClick={() => toggle(c.userId)} className="flex w-full items-center gap-3 px-2 py-2.5 text-left">
                    <span className={`rounded-full p-[2px] ${on ? "shadow-[0_0_0_2.5px_var(--color-brand)]" : ""}`}>
                      <Avatar name={c.name} color={c.color} picture={c.picture} size={42} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.name}</span>
                      {c.emailHint ? <span className="block truncate text-[0.8rem] text-muted">{c.emailHint}</span> : null}
                    </span>
                    <span className={`grid size-7 shrink-0 place-items-center rounded-full ${on ? "bg-brand text-on-brand" : "border-[1.5px] border-line-2"}`}>
                      {on ? <Check className="size-4" strokeWidth={3} /> : null}
                    </span>
                  </button>
                </li>
              );
            })}
            {shown.length === 0 ? <li className="px-2 py-4 text-sm text-muted">Nobody called “{q}”. Add them by email below.</li> : null}
          </ul>
          {!all && !q && filtered.length > 6 ? (
            <button type="button" className="mt-2 w-full py-1.5 text-sm font-semibold text-brand" onClick={() => setAll(true)}>Show all {filtered.length}</button>
          ) : null}
        </fieldset>
      ) : null}

      <div>
        <label htmlFor="pp-email" className="label">{contacts.length ? "Someone new? Add their Gmail" : "Add people by their Gmail"}</label>
        <div className="flex gap-2">
          <input
            id="pp-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            className="field"
            value={draft}
            aria-invalid={bad || undefined}
            placeholder="friend@gmail.com"
            onChange={(e) => { setDraft(e.target.value); setBad(false); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addEmail(); } }}
          />
          <button type="button" className="btn btn-ghost shrink-0" onClick={addEmail} disabled={!draft.trim()}>Add</button>
        </div>
        {bad ? <p role="alert" className="mt-2 text-sm text-owe">That doesn&apos;t look like an email address.</p> : null}
        {emails.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {emails.map((e) => (
              <li key={e} className="chip pr-1.5">
                <Mail className="size-4 text-brand" aria-hidden /> {e}
                <button type="button" aria-label={`Remove ${e}`} className="grid size-6 place-items-center rounded-full hover:bg-line" onClick={() => { const next = emails.filter((x) => x !== e); setEmails(next); report(picked, next); }}>
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        <p className="mt-2 text-sm text-muted">If they already use Tab they&apos;re added straight away. If not, they&apos;re linked automatically the first time they sign in with that Google account.</p>
      </div>
    </div>
  );
}
