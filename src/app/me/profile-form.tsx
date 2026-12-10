"use client";
import { useActionState, useState } from "react";
import { Check, Copy, Send } from "lucide-react";
import { updateProfile } from "@/app/actions/profile";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";

export function ProfileForm({ name, upiId }: { name: string; upiId: string }) {
  const [state, action] = useActionState(updateProfile, undefined);
  return (
    <form action={action} className="mt-8 space-y-5">
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" defaultValue={name} className="field" maxLength={40} required />
      </div>
      <div>
        <label htmlFor="upiId" className="label">UPI ID</label>
        <input id="upiId" name="upiId" defaultValue={upiId} className="field" placeholder="yourname@okhdfcbank" autoCapitalize="off" autoCorrect="off" spellCheck={false} inputMode="email" />
        <p className="mt-2 text-sm text-muted">Friends who owe you get a one-tap &ldquo;Pay via UPI&rdquo; button.</p>
      </div>
      <ErrorText>{state?.error}</ErrorText>
      {state?.ok ? <p className="flex items-center gap-2 text-sm text-owed"><Check className="size-4" /> Saved</p> : null}
      <Submit>Save</Submit>
    </form>
  );
}

export function LoginLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-4 flex gap-2">
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={async () => {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }}
      >
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy link"}
      </button>
      <a className="btn btn-ghost btn-sm" href={`https://wa.me/?text=${encodeURIComponent(`My Tab sign-in link (private): ${url}`)}`} target="_blank" rel="noreferrer">
        <Send className="size-4" /> Send to myself
      </a>
    </div>
  );
}
