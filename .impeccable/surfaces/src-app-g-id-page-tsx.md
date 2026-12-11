---
version: 1
slug: "src-app-g-id-page-tsx"
primary_target: "src/app/g/[id]/page.tsx"
related_targets: ["src/app/g/[id]/expense-form.tsx","src/app/groups/page.tsx","src/app/g/[id]/settle/settle-form.tsx"]
---

# Tab app screens (group home, add expense, settle, groups, profile)

Mode: Operate. Phone-first web app; desktop is a centred phone-width column.
Audience: young Indian friend groups splitting trips, flats and meals, usually seconds after paying.
Constraints: every existing flow, label and action keeps working; no new steps; light + dark + system themes.

## Direction contract

THESIS: Your friends are the interface. People appear as big pastel face-bubbles everywhere money touches them, so "who" is read before "how much". Refuses the category default of grey ledger rows with tiny initials.

OWN-WORLD: Royal blue (#2C46D6) owns the shell: a full-bleed blue balance header on group and groups screens, blue primary buttons, blue selection rings. Cool near-white ground (#F2F4FB), pure white rounded cards (24px), navy ink (#11173A). Money states: mint for "get back", coral for "owe". Avatars are pastel circles (peach, mint, lilac, sky, butter, rose) with deep-toned initials. Bricolage Grotesque for headings and big amounts; Geist for UI text with tabular numerals. Dark theme: deep navy ground, indigo cards, lighter blue.

STORY: Open a group and see your balance in one sentence on blue, who's in as bubbles, then bills as cards. Add a bill: type amount, tap faces to include, save. Settle: tap the person you owe, pay by UPI, record.

FIRST VIEWPORT: Group home on a 390px phone. Top: back + group name on blue. Blue header block (rounded bottom) holding "You get back ₹1,250" in 44px Bricolage, white, with the member bubble stack and a white "Settle up" pill. Below on the cool ground: "To settle up" row of white cards, then day-grouped bill cards. Fixed bottom: full-width blue "Add expense" button.

FORM: pinned whole by the user, world and first-surface experience both. seed: none (pinned): "the ui looks cool can you change the ui entirely and use this" (a Dribbble "Split Transaction" reference: recent-bill cards with big amounts, avatar bubbles to add members, per-person split), then "Royal blue + white". The user delegated which playful pieces to keep ("what do you think is more user friendly"); kept: face-bubbles and bill cards; dropped: split sliders and slide-to-confirm. Signature move: tappable face-bubbles with a blue ring and check badge when included, share amount under each face.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
