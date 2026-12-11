import "server-only";
import { ObjectId } from "mongodb";
import { collections } from "./groups";
import type { UserDoc } from "./session";
import type { GoogleProfile } from "./google";
import { pickColor, token } from "./ids";

/**
 * Moves every group membership of `from` (a name-only guest) onto `to` (a Google account),
 * so nothing the guest recorded is lost. Expenses point at member ids, not user ids,
 * so swapping the member's userId carries all history over.
 * A group where both are already members is left alone (both entries keep their history).
 */
export async function mergeGuestInto(from: UserDoc, to: UserDoc): Promise<void> {
  const { groups, users } = await collections();
  const list = await groups.find({ "members.userId": from._id }).toArray();
  let blocked = 0;
  for (const g of list) {
    if (g.members.some((m) => m.userId?.equals(to._id))) {
      blocked++;
      continue;
    }
    await groups.updateOne(
      { _id: g._id, "members.userId": { $ne: to._id } },
      { $set: { "members.$[m].userId": to._id, "members.$[m].name": to.name } },
      { arrayFilters: [{ "m.userId": from._id }] },
    );
  }
  if (blocked === 0 && !from.googleSub) await users.deleteOne({ _id: from._id, googleSub: { $exists: false } });
}

/** Resolves the account to sign into after Google confirms who this is. */
export async function accountForGoogle(profile: GoogleProfile, current: UserDoc | null): Promise<UserDoc> {
  const { users } = await collections();
  const linked = await users.findOne({ googleSub: profile.sub });

  if (linked) {
    // Signed in on this device as a guest? Bring that guest's groups along.
    if (current && !current._id.equals(linked._id) && !current.googleSub) await mergeGuestInto(current, linked);
    const fresh = {
      ...(profile.email && profile.email !== linked.email ? { email: profile.email } : {}),
      ...(profile.picture && profile.picture !== linked.googlePicture ? { googlePicture: profile.picture } : {}),
      // Only follow Google's photo if they haven't chosen their own.
      ...(profile.picture && !linked.pictureCustom && profile.picture !== linked.picture ? { picture: profile.picture } : {}),
    };
    if (Object.keys(fresh).length) await users.updateOne({ _id: linked._id }, { $set: fresh });
    return linked;
  }

  if (current && !current.googleSub) {
    // First Google sign-in for this guest: attach Google to the existing profile.
    const res = await users.findOneAndUpdate(
      { _id: current._id, googleSub: { $exists: false } },
      { $set: { googleSub: profile.sub, ...(profile.email ? { email: profile.email } : {}), ...(profile.picture ? { googlePicture: profile.picture, ...(current.pictureCustom ? {} : { picture: profile.picture }) } : {}) } },
      { returnDocument: "after" },
    );
    if (res) return res;
  }

  const name = (profile.givenName || profile.name || profile.email?.split("@")[0] || "Friend").slice(0, 40);
  const doc: UserDoc = {
    _id: new ObjectId(),
    name,
    color: pickColor(name + Date.now()),
    loginKey: token(18),
    sessionVersion: 1,
    createdAt: new Date(),
    googleSub: profile.sub,
    ...(profile.email ? { email: profile.email } : {}),
    ...(profile.picture ? { picture: profile.picture, googlePicture: profile.picture } : {}),
  };
  await users.insertOne(doc);
  return doc;
}
