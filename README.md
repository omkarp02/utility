# Tab — split bills with friends

Create a group, share one link, add bills (with a receipt photo), split them equally, by exact
amounts, or by shares, and settle up in the fewest payments (with UPI links and QR).

Plan and review decisions: [docs/PLAN.md](docs/PLAN.md).

## Stack
Next.js 16 (App Router, server actions) · MongoDB · Vercel Blob · Tailwind v4.

## Run locally
```bash
cp .env.example .env.local   # fill in values
npm install --legacy-peer-deps
npm run dev
```
Receipt photo upload needs `BLOB_READ_WRITE_TOKEN`; everything else works without it.

## Tests
```bash
npx vitest run
```
The money engine (`src/lib/money.ts`) works in integer paise and is unit-tested.
