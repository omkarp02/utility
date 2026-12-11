"use client";
import { useState } from "react";
import { Check, Copy, Share2, UserPlus } from "lucide-react";

export function InviteCard({ url, groupName }: { url: string; groupName: string }) {
  const [copied, setCopied] = useState(false);
  const text = `Join "${groupName}" on Tab so we can split expenses:`;
  async function share() {
    if (navigator.share) {
      try { await navigator.share({ title: groupName, text, url }); return; } catch { /* cancelled */ }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank");
  }
  return (
    <section className="card mt-6 p-5">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-[18px] bg-brand-soft text-brand"><UserPlus className="size-5" strokeWidth={2} /></span>
        <div>
          <h2 className="display text-[1.2rem]">Get everyone in</h2>
          <p className="mt-1 text-sm text-ink-2">Anyone with this link can join and see the group&apos;s expenses.</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={share} className="btn btn-ink btn-sm flex-1"><Share2 className="size-4" /> Share invite link</button>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }}
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy"}
        </button>
      </div>
    </section>
  );
}
