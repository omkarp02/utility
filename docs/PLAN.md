# Split — shared expenses, settled in a few taps

Working name: **Tab** (as in "put it on the tab"). One person creates a group, shares a link,
friends join, anyone adds a bill (with a photo of the receipt), picks who it's split between,
and the app keeps a running "who owes whom" with the fewest possible payments.

## 1. Who it's for, and the core loop

Friends on a trip, flatmates, an office lunch crew. Mostly on phones, mostly in India (₹, UPI).

The loop the whole UI is designed around — it must take **under 15 seconds**:

1. Open the group → big "Add expense" button (thumb-reachable, bottom of screen).
2. Snap/attach the receipt (optional), type the amount, a short note.
3. Split defaults to "everyone, equally, paid by me" → Save. Customising is one tap away.

Everything else (balances, settle up, history) is read-mostly.

## 2. Features

### MVP (this build)
**Profile**
- Sign up with name + email + password; session in an httpOnly signed cookie.
- Profile: display name, avatar colour/initials, optional photo, optional **UPI ID** (enables "Pay via UPI").

**Groups**
- Create group: name, emoji/cover, currency (default INR), optional type (Trip / Home / Couple / Other).
- **Invite link**: `/join/<token>` — share via native share sheet, WhatsApp, copy. Creator can regenerate the token (kills old link).
- Joining: if not signed in, the join page lets you create a profile inline and lands you in the group — no dead ends.
- Members list with avatars. Creator = admin: can remove members (only if their balance is zero), rename group.
- **Placeholder members**: admin can add "Ravi (not joined yet)" so expenses can be split before he joins; when Ravi joins through the link he can claim that placeholder.

**Expenses**
- Fields: amount, description, category (auto-guessed from description: food, travel, stay, fuel, groceries, shopping, fun, other), date (default today), paid by (default me), receipt photos (0–3), note.
- Split modes:
  - **Equally** among selected members (default: all).
  - **Exact amounts** — live "₹X left to assign" indicator; Save disabled until it hits 0.
  - **Percentages** — must sum to 100.
  - **Shares** — e.g. 2 : 1 : 1 (couple counts double).
  - **Itemised** (phase 2) — assign receipt line items to people.
- Money stored as **integer paise**; rounding remainders go to the payer-side deterministic order so totals always reconcile exactly.
- Edit / delete expense (creator of the expense or the group admin). Deleting is soft (kept in activity).
- Receipt image viewer (tap to zoom).

**Balances & settling**
- Group home shows **your** position first, big: "You are owed ₹2,340" / "You owe ₹560" / "All settled".
- Per-member net balances.
- **Simplified debts**: minimum set of transfers (greedy max-creditor/max-debtor), toggleable to see raw pairwise.
- **Settle up**: record a payment A → B (amount pre-filled). If B has a UPI ID, a "Pay ₹560 via UPI" button opens `upi://pay?...` on phones; you confirm back in the app.
- Settlements appear in the activity feed and adjust balances.

**Activity & insight**
- Group feed: expenses + settlements, grouped by day, filter by member/category, search.
- Group stats: total spent, per-category breakdown, per-person "paid vs. share".
- Home dashboard across groups: net across all groups, list of groups with your balance in each.

### Phase 2 (designed for, not built now)
- **Receipt scan**: OCR the uploaded photo (Claude vision) → prefill total, date, merchant, line items → itemised split.
- Recurring expenses (rent, subscriptions).
- Multiple payers on one expense.
- Multi-currency per expense with conversion.
- Reminders / nudges ("Ask Ravi for ₹560" pre-written WhatsApp message) — partially in MVP as a share link.
- Export CSV, PWA install + offline queue, Google sign-in.

## 3. UX principles
- **Defaults do the work**: paid by me, split equally, everyone, today. Custom split is an expandable sheet, not a separate page.
- **Numbers are the hero**: large tabular figures, sign shown by colour *and* words ("owes"/"gets back") for accessibility.
- **Mobile-first single column**, max-width ~560px on desktop with a calm side margin; bottom action bar.
- **Never a dead end**: invite link works logged-out; empty states tell you the one next action.
- Visual direction: warm paper-like neutral background, ink-dark text, one confident accent (deep green for "you get back", brick red for "you owe"), a characterful serif for headings + a clean grotesk for UI, tabular numerals. No purple gradients, no glassmorphism, no generic card-grid dashboards, no emoji confetti.

## 4. Tech

- **Next.js (App Router, TypeScript)**, Server Components + **Server Actions** for mutations, a few Route Handlers (blob upload token, UPI). No separate backend.
- **MongoDB** via the official `mongodb` driver (cached client for serverless), `zod` for input validation.
- **Vercel Blob** for receipt/avatar images, client-side upload via `@vercel/blob/client` + `handleUpload` route (auth-checked, image types only, 8 MB cap). Images compressed client-side before upload.
- **Auth**: bcryptjs password hash, `jose` JWT in httpOnly, Secure, SameSite=Lax cookie; middleware gates `/app` routes.
- Styling: Tailwind CSS v4, hand-built components (no stock UI kit look).
- Deploy: Vercel; env vars `MONGODB_URI`, `MONGODB_DB`, `AUTH_SECRET`, `BLOB_READ_WRITE_TOKEN`.

### Data model (collections)
```
users        { _id, name, email (unique, lowercased), passwordHash, upiId?, avatarUrl?, color, createdAt }
groups       { _id, name, emoji, currency, type, createdBy, inviteToken (unique), createdAt,
               members: [{ id (string), userId? , name, color, role: 'admin'|'member', joinedAt, removed? }] }
expenses     { _id, groupId, description, category, amount (paise), date, paidBy (memberId),
               splitMode, splits: [{ memberId, amount (paise), weight? }], receipts: [url],
               note, createdBy, createdAt, updatedAt, deletedAt? }
settlements  { _id, groupId, from (memberId), to (memberId), amount, method: 'cash'|'upi'|'other',
               note, createdBy, createdAt, deletedAt? }
```
Indexes: `users.email` unique, `groups.inviteToken` unique, `groups.members.userId`,
`expenses {groupId, date:-1}`, `settlements {groupId, createdAt:-1}`.

Members are embedded with their own `id` so placeholders (no `userId`) work and expenses never
reference a user directly. Balances are computed on read from expenses + settlements
(groups are small: hundreds of rows) — no denormalised balance that can drift.

### Split engine (pure, unit-tested)
`computeSplits(amount, mode, participants)` → `[{memberId, amount}]` summing exactly to `amount`.
`computeBalances(expenses, settlements)` → `Map<memberId, net>`.
`simplifyDebts(balances)` → `[{from, to, amount}]`.

### Routes
```
/                      landing (signed out) or redirect to /groups
/signup /login
/groups                dashboard: all groups + overall net
/groups/new
/g/[id]                group home: my balance, simplified debts, activity
/g/[id]/add            add expense (also /g/[id]/e/[expenseId]/edit)
/g/[id]/e/[expenseId]  expense detail + receipt
/g/[id]/settle         settle up
/g/[id]/members        members + invite link
/g/[id]/stats
/join/[token]          join flow
/me                    profile (name, UPI ID, sign out)
/api/upload            Vercel Blob handleUpload
```

### Security
- Every group read/write checks the caller is a current member (server-side, in one helper).
- Invite token: 22-char random URL-safe string; regenerable.
- Secrets only in env; `.env.local` git-ignored.

## 5. Build order
1. Scaffold, env, db client, auth (signup/login/logout, middleware).
2. Split engine + tests.
3. Groups: create, invite link, join (incl. sign-up inline), members, placeholders.
4. Expenses: add/edit/delete with split modes + receipt upload.
5. Balances, simplified debts, settle up (+ UPI link).
6. Activity feed, stats, dashboard.
7. Polish, empty states, responsive check, production build, Vercel deploy.

## 6. Review decisions (plan reviewed by an agent; these override the sections above)

Adopted:
- **No passwords.** A profile is a name (+ optional UPI ID). The device keeps a long-lived session
  cookie; the profile page offers a private **"login link"** (`/k/<secret>`) to open the account on
  another device — WhatsApp it to yourself. `sessionVersion` in the JWT lets "sign out other devices"
  rotate the link and kill old sessions.
- **Joining is a POST.** `/join/[token]` shows only group name + who invited you, and a Join button
  (link previews can't join you). Non-members see no balances or member list.
- **Placeholders:** created at group creation ("Who's coming?") or later. Claimed during join with one
  atomic `updateOne` that requires `userId` unset and caller not already a member; logged in activity.
- **Rejoin** restores the soft-removed member entry instead of creating a duplicate.
- **Every server action** re-reads the session, checks membership, queries `{_id, groupId}` together,
  validates every member id, and **recomputes splits on the server** from mode + inputs.
- **Money:** amount strings parsed straight to paise (supports `1,20,000.50` and `450+120`);
  largest-remainder rounding with ties by member order; computed splits are stored and are the
  source of truth.
- **Removed members are soft-removed** and stay on old expenses (shown greyed); can't be picked for
  new ones; their balances still count. Anyone can remove a member only at zero balance.
- **Idempotency:** each form submit carries a client-generated id with a unique index; Save is
  disabled while pending. Expenses carry `version`; a stale edit is rejected with "someone just edited this".
- **Blob:** upload token requires session + membership (groupId in clientPayload), images only,
  8 MB; client converts to JPEG and downsizes first (handles iPhone HEIC). The server only accepts
  receipt URLs on our own Blob host. No reliance on `onUploadCompleted`.
- **Dates** are `YYYY-MM-DD` strings from the client. **INR only** for MVP.
- **Everyone in a group has equal rights**; all edits are attributed in the activity feed.
- **Settle up:** UPI button + QR of the same `upi://pay` URI + copy UPI ID, then one-tap "record it".
  WhatsApp reminder (`wa.me` pre-written message) to ask someone to pay.
- PWA manifest (installable), "edited by X" on expenses, explanation line on simplified debts,
  settlements can be deleted.

Cut from MVP: percentages split, stats page, feed search/filters, category auto-guess (manual
picker kept), group type/cover, avatar photo upload, multiple receipts (1), admin role.
