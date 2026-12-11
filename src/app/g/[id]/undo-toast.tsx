"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { restoreExpense } from "@/app/actions/expenses";

export function UndoToast({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const [open, setOpen] = useState(true);
  const [pending, start] = useTransition();
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => { setOpen(false); router.replace(`/g/${groupId}`, { scroll: false }); }, 6000);
    return () => clearTimeout(t);
  }, [groupId, router]);
  if (!open) return null;
  return (
    <div role="status" className="rise fixed inset-x-0 bottom-24 z-30 mx-auto flex w-[calc(100%-2.5rem)] max-w-md items-center justify-between rounded-full bg-ink px-5 py-3 text-paper shadow-[var(--shadow-lift)]">
      <span>Expense deleted</span>
      <button
        className="font-semibold underline underline-offset-4"
        disabled={pending}
        onClick={() => start(async () => { await restoreExpense(groupId, expenseId); setOpen(false); router.replace(`/g/${groupId}`, { scroll: false }); })}
      >
        Undo
      </button>
    </div>
  );
}
