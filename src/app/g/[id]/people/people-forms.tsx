"use client";
import { useActionState, useState, useTransition } from "react";
import { addPeople, claimPlaceholder, deleteGroup, removeMember, renameGroup, resetInvite, restoreMember, setArchived } from "@/app/actions/groups";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";
import { PeoplePicker, type PickContact } from "@/components/people-picker";

export function AddPeople({ groupId, contacts }: { groupId: string; contacts: PickContact[] }) {
  const [state, action] = useActionState(addPeople.bind(null, groupId), undefined);
  const [count, setCount] = useState(0);
  const [round, setRound] = useState(0);
  const [lastOk, setLastOk] = useState<typeof state>(undefined);
  // A fresh picker after each successful add, so picked people don't linger.
  if (state?.ok && state !== lastOk) { setLastOk(state); setRound((r) => r + 1); setCount(0); }
  return (
    <form action={action} className="mt-10">
      <h2 className="display text-[1.25rem]">Add people</h2>
      <p className="mb-4 mt-1 text-sm text-muted">Pick friends from your other groups, or add anyone by their Gmail.</p>
      <PeoplePicker key={round} contacts={contacts} onChange={setCount} />
      <ErrorText>{state?.error}</ErrorText>
      <Submit className="btn btn-ink mt-5 w-full" pendingText="Adding…" disabled={!count}>{count ? `Add ${count} ${count === 1 ? "person" : "people"}` : "Add people"}</Submit>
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

export function RestoreButton({ groupId, memberId, name }: { groupId: string; memberId: string; name: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <div className="flex items-center gap-2">
      {err ? <span className="text-xs text-owe">{err}</span> : null}
      <button className="text-sm text-muted link" disabled={pending} aria-label={`Add ${name} back`} onClick={() => start(async () => { const r = await restoreMember(groupId, memberId); if (r?.error) setErr(r.error); })}>
        {pending ? "Adding…" : "Add back"}
      </button>
    </div>
  );
}

export function ClaimButton({ groupId, placeholderId, name }: { groupId: string; placeholderId: string; name: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const [ask, setAsk] = useState(false);
  if (!ask) return <button className="text-sm font-medium text-ink link" onClick={() => setAsk(true)}>That&apos;s me</button>;
  return (
    <div className="max-w-[15rem] text-right">
      <p className="text-xs text-ink-2">You&apos;ll take over {name}&apos;s place. Anything already split with you is combined with theirs.</p>
      {err ? <p className="mt-1 text-xs text-owe">{err}</p> : null}
      <div className="mt-2 flex justify-end gap-3">
        <button className="text-sm text-muted" onClick={() => setAsk(false)}>Cancel</button>
        <button
          className="btn btn-ink btn-sm h-8 px-3"
          disabled={pending}
          onClick={() => start(async () => { const r = await claimPlaceholder(groupId, placeholderId); if (r?.error) setErr(r.error); })}
        >
          {pending ? "…" : `I'm ${name}`}
        </button>
      </div>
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

export function ArchiveButton({ groupId, archived }: { groupId: string; archived: boolean }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  return (
    <div className="mt-6">
      <button
        className="text-sm font-medium text-ink-2 link"
        disabled={pending}
        onClick={() => start(async () => { const r = await setArchived(groupId, !archived); if (r?.error) setErr(r.error); })}
      >
        {pending ? "Saving…" : archived ? "Unarchive group" : "Archive group"}
      </button>
      <p className="mt-1 text-sm text-muted">
        {err ?? (archived
          ? "It's in the Archived section of your groups. Unarchive to move it back."
          : "Moves it to the Archived section of your groups, for you only. Nothing is deleted and you can still open it.")}
      </p>
    </div>
  );
}

export function DeleteGroup({ groupId, name, settled }: { groupId: string; name: string; settled: boolean }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [err, setErr] = useState<string>();
  const [pending, start] = useTransition();
  if (!settled) {
    return (
      <div className="mt-6">
        <p className="text-sm font-medium text-muted">Delete group</p>
        <p className="mt-1 text-sm text-muted">You can delete the group once everyone is settled up. Until then, you can archive it.</p>
      </div>
    );
  }
  if (!open) {
    return (
      <div className="mt-6">
        <button className="text-sm font-medium text-owe link" onClick={() => setOpen(true)}>Delete group</button>
        <p className="mt-1 text-sm text-muted">Removes the group and its history for everyone.</p>
      </div>
    );
  }
  return (
    <div className="mt-6 rounded-2xl bg-owe-bg p-4">
      <p className="text-sm text-owe">
        This deletes “{name}”, every expense and payment in it, for everyone in the group. The invite link stops working. Type the group&apos;s name to confirm.
      </p>
      <input className="field mt-3" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={name} aria-label="Group name" autoComplete="off" />
      {err ? <p className="mt-2 text-sm font-medium text-owe">{err}</p> : null}
      <div className="mt-3 flex gap-2">
        <button
          className="btn btn-sm bg-owe text-white disabled:opacity-50"
          disabled={pending || typed.trim().toLowerCase() !== name.trim().toLowerCase()}
          onClick={() => start(async () => { const r = await deleteGroup(groupId, typed); if (r?.error) setErr(r.error); })}
        >
          {pending ? "Deleting…" : "Delete for everyone"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => { setOpen(false); setTyped(""); setErr(undefined); }}>Cancel</button>
      </div>
    </div>
  );
}
