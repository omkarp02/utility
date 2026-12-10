"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteExpense } from "@/app/actions/expenses";

export function DeleteExpense({ groupId, expenseId }: { groupId: string; expenseId: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <button
      className="mt-10 flex items-center gap-2 text-sm font-medium text-owe"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await deleteExpense(groupId, expenseId);
          if (!r.error) router.push(`/g/${groupId}?deleted=${expenseId}`);
        })
      }
    >
      <Trash2 className="size-4" /> {pending ? "Deleting…" : "Delete expense"}
    </button>
  );
}
