import { notFound } from "next/navigation";
import { requireUser } from "@/lib/session";
import { loadGroupFor, collections, parseId } from "@/lib/groups";
import { formatINR } from "@/lib/money";
import { Page, TopBar, dayLabel } from "@/components/ui";
import { DeleteSettlement } from "./delete-settlement";

export default async function SettlementDetail({ params }: PageProps<"/g/[id]/s/[sid]">) {
  const { id, sid } = await params;
  const user = await requireUser(`/g/${id}`);
  const { group, me } = await loadGroupFor(user, id);
  const _id = parseId(sid);
  const { settlements } = await collections();
  const s = _id ? await settlements.findOne({ _id, groupId: group._id }) : null;
  if (!s) notFound();
  const name = (mid: string) => (mid === me.id ? "You" : group.members.find((m) => m.id === mid)?.name ?? "Someone");
  return (
    <Page>
      <TopBar back={`/g/${id}`} title={group.name} />
      <p className="mt-4 text-sm text-muted">Payment · {dayLabel(s.date)} · {s.method === "upi" ? "UPI" : s.method === "cash" ? "Cash" : "Other"}</p>
      <h1 className="display mt-2 text-[2.5rem] leading-tight">{name(s.from)} paid {name(s.to).replace(/^You$/, "you")}</h1>
      <p className="num mt-3 text-[2rem] font-semibold">{formatINR(s.amount)}</p>
      <p className="mt-6 text-sm text-muted">Recorded by {name(s.createdBy).replace(/^You$/, "you")}</p>
      {s.deletedAt ? <p className="mt-6 rounded-xl bg-owe-bg px-4 py-3 text-sm text-owe">This payment was deleted and no longer counts.</p> : <DeleteSettlement groupId={id} settlementId={sid} />}
    </Page>
  );
}
