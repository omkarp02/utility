import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 pt-24">
      <h1 className="display text-[2.5rem]">Nothing here.</h1>
      <p className="mt-3 text-ink-2">This page doesn&apos;t exist, or you&apos;re not in the group it belongs to.</p>
      <Link href="/groups" className="btn btn-ink mt-8">Go to your groups</Link>
    </main>
  );
}
