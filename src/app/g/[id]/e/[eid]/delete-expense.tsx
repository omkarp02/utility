"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, Trash2 } from "lucide-react";
import { deleteExpense, restoreExpense } from "@/app/actions/expenses";

export function DeleteExpense({ groupId, expenseId, settledCount }: { groupId: string; expenseId: string; settledCount: number }) {
  const [pending, start] = useTransition();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<string>();
  const router = useRouter();
  if (!ask) {
    return (
      <button className="mt-10 flex items-center gap-2 text-sm font-medium text-owe" onClick={() => setAsk(true)}>
        <Trash2 className="size-4" /> Delete expense
      </button>
    );
  }
  return (
    <div className="mt-10 rounded-2xl bg-owe-bg p-4">
      <p className="text-sm text-owe">
        {settledCount > 0
          ? `${settledCount === 1 ? "Someone has" : `${settledCount} people have`} already settled this. Deleting it changes everyone's balance, so they may end up being owed money back.`
          : "Everyone's balance will update. You can restore it from the group's activity."}
      </p>
      {err ? <p className="mt-2 text-sm font-medium text-owe">{err}</p> : null}
      <div className="mt-3 flex gap-2">
        <button
          className="btn btn-sm bg-owe text-white"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await deleteExpense(groupId, expenseId);
              if (r.error) return setErr(r.error);
              router.push(`/g/${groupId}?deleted=${expenseId}`);
            })
          }
        >
          {pending ? "Deleting…" : "Delete"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setAsk(false)}>Keep it</button>
      </div>
    </div>
  );
}

export function RestoreExpense({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string>();
  const router = useRouter();
  return (
    <div className="mt-6">
      <button
        className="btn btn-ghost btn-sm"
        disabled={pending}
        onClick={() => start(async () => { const r = await restoreExpense(groupId, expenseId); if (r.error) setErr(r.error); else router.refresh(); })}
      >
        <RotateCcw className="size-4" /> {pending ? "Restoring…" : "Restore expense"}
      </button>
      {err ? <p className="mt-2 text-sm text-owe">{err}</p> : null}
    </div>
  );
}
