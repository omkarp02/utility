"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { addPlaceholder, removeMember, renameGroup, resetInvite } from "@/app/actions/groups";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";

export function AddPerson({ groupId }: { groupId: string }) {
  const [state, action] = useActionState(addPlaceholder.bind(null, groupId), undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="mt-8">
      <label htmlFor="pname" className="label">Add someone who hasn&apos;t joined</label>
      <div className="flex gap-2">
        <input id="pname" name="name" className="field" maxLength={40} placeholder="Name" required />
        <Submit className="btn btn-ghost shrink-0" pendingText="Adding…">Add</Submit>
      </div>
      <p className="mt-2 text-sm text-muted">You can split with them right away. When they join with the link, they pick their name.</p>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}

export function RemoveButton({ groupId, memberId, label, name }: { groupId: string; memberId: string; label: string; name: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const [ask, setAsk] = useState(false);
  if (!ask) return <button className="text-sm text-muted link" onClick={() => setAsk(true)}>{label}</button>;
  return (
    <div className="flex items-center gap-2">
      {err ? <span className="text-xs text-owe">{err}</span> : null}
      <button
        className="btn btn-sm bg-owe px-3 text-white"
        disabled={pending}
        aria-label={`${label} ${name}`}
        onClick={() => start(async () => { const r = await removeMember(groupId, memberId); if (r?.error) setErr(r.error); })}
      >
        {pending ? "…" : label}
      </button>
      <button className="text-sm text-muted" onClick={() => setAsk(false)}>Cancel</button>
    </div>
  );
}

export function RenameGroup({ groupId, name }: { groupId: string; name: string }) {
  const [state, action] = useActionState(renameGroup.bind(null, groupId), undefined);
  return (
    <form action={action} className="mt-5">
      <label htmlFor="gname" className="label">Group name</label>
      <div className="flex gap-2">
        <input id="gname" name="name" defaultValue={name} className="field" maxLength={50} required />
        <Submit className="btn btn-ghost shrink-0">Save</Submit>
      </div>
      <ErrorText>{state?.error}</ErrorText>
    </form>
  );
}

export function ResetLink({ groupId }: { groupId: string }) {
  const [pending, start] = useTransition();
  const [done, setDone] = useState(false);
  return (
    <div className="mt-6">
      <button className="text-sm font-medium text-ink-2 link" disabled={pending} onClick={() => start(async () => { await resetInvite(groupId); setDone(true); })}>
        {pending ? "Resetting…" : "Reset invite link"}
      </button>
      <p className="mt-1 text-sm text-muted">{done ? "Done. The old link no longer works; share the new one above." : "Use this if the link went somewhere it shouldn't. People already in the group stay."}</p>
    </div>
  );
}
