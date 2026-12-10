"use client";
import { useActionState } from "react";
import { startProfile } from "@/app/actions/profile";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";

export function StartForm({ next }: { next: string }) {
  const [state, action] = useActionState(startProfile, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="next" value={next} />
      <label htmlFor="name" className="label">Your name</label>
      <input id="name" name="name" className="field" autoFocus autoComplete="given-name" maxLength={40} placeholder="e.g. Omkar" required />
      <ErrorText>{state?.error}</ErrorText>
      <div className="mt-6"><Submit pendingText="One moment…">Continue</Submit></div>
      <p className="mt-4 text-sm text-muted">Just your name keeps you signed in on this device only. You can connect Google later from your profile.</p>
    </form>
  );
}
