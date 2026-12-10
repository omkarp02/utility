"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSettlement } from "@/app/actions/expenses";

export function DeleteSettlement({ groupId, settlementId }: { groupId: string; settlementId: string }) {
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  if (!confirm) return <button className="mt-10 text-sm font-medium text-owe" onClick={() => setConfirm(true)}>Delete this payment</button>;
  return (
    <div className="mt-10 rounded-2xl bg-owe-bg p-4">
      <p className="text-sm text-owe">Balances will go back to how they were before this payment.</p>
      <div className="mt-3 flex gap-2">
        <button className="btn btn-sm bg-owe text-white" disabled={pending} onClick={() => start(async () => { await deleteSettlement(groupId, settlementId); router.push(`/g/${groupId}`); router.refresh(); })}>
          {pending ? "Deleting…" : "Delete payment"}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => setConfirm(false)}>Keep it</button>
      </div>
    </div>
  );
}
