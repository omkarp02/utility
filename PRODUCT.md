# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Groups of friends in India, mostly young (students and early-career), splitting shared costs: trips, flats, restaurant bills, nights out. One person creates the group and shares a link (usually on WhatsApp); others join with Google. Used mostly on phones, often right after paying, standing at the counter or in a cab.

## Product Purpose
Tab keeps a running, trustworthy record of who paid what and who owes whom inside a group, so friends can settle up without arguments. Success: adding a bill takes seconds, everyone can see the same numbers, and settling up ends with a UPI payment.

## Positioning
Built for how Indian friend groups actually pay: amounts in ₹ with Indian grouping, one-tap UPI payment to the person you owe, settle-up in the fewest transfers, and invite-by-link with no app install.

## Operating Context
- Web app (Next.js) installed to the home screen or opened from a WhatsApp link.
- Google is the only sign-in.
- Money moves outside the app via UPI apps (GPay, PhonePe, Paytm); the app records payments, it does not process them.
- Receipts are photographed with the phone camera.

## Capabilities and Constraints
- Groups: create, share invite link, join, people added by name before they join ("That's me" claim), creator-only remove/rename/reset link/delete, per-person archive.
- Expenses: amount (with sums like 450+120), description, category, receipt photo, who paid, split equally / by exact amounts / by shares, date, note; edit, delete with confirmation, restore.
- Balances computed from all expenses and payments; "settled / still to pay" status per person per expense.
- Settle up: suggested transfers, UPI deep link + QR, record payment (UPI / cash / other).
- Light, dark and system themes.
- Members who left are locked: their balances cannot change.

## Brand Commitments
- Name: Tab.
- The user explicitly wants the interface to feel attractive and current for a young audience while staying simple, few-tap and easy to understand. Ease of use wins over decoration.

## Evidence on Hand
No real testimonials, user counts, or partner logos exist. Do not invent them.

## Product Principles
1. The common action (add a bill) is always one tap away and finishes in seconds.
2. Money is never ambiguous: who paid, who owes, and how much are always stated plainly.
3. Nothing changes a balance silently; every change is visible to the group.
4. Friendly, not childish: playful touches never hide or slow down the numbers.
