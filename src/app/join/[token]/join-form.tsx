"use client";
import { useActionState, useState } from "react";
import { joinGroup } from "@/app/actions/groups";
import { Submit } from "@/components/submit";
import { ErrorText } from "@/components/ui";

export function JoinForm({ token, signedInAs, open }: { token: string; signedInAs: string; open: { id: string; name: string }[] }) {
  const [state, action] = useActionState(joinGroup, undefined);
  const [claim, setClaim] = useState("");
  const picked = open.find((o) => o.id === claim);

  return (
    <form action={action} className="mt-10 space-y-6">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="claim" value={claim} />
      {open.length > 0 ? (
        <fieldset>
          <legend className="label">Are you one of these?</legend>
          <div className="flex flex-wrap gap-2">
            {open.map((o) => (
              <button
                type="button"
                key={o.id}
                className="chip"
                aria-pressed={claim === o.id}
                onClick={() => setClaim(claim === o.id ? "" : o.id)}
              >
                {o.name}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted">Pick your name to take over anything already split with you.</p>
        </fieldset>
      ) : null}

      <p className="text-ink-2">Joining as <strong className="font-semibold">{signedInAs}</strong>{picked ? <> and taking over &ldquo;{picked.name}&rdquo;</> : null}.</p>
      <ErrorText>{state?.error}</ErrorText>
      <Submit pendingText="Joining…">Join group</Submit>
    </form>
  );
}
