export function ListSkeleton() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-[max(env(safe-area-inset-top),1rem)]" aria-busy="true" aria-label="Loading">
      <div className="h-14" />
      <div className="skeleton mt-2 h-40 w-full rounded-[32px]" />
      <div className="mt-8 space-y-3">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-20 w-full rounded-[24px]" />)}
      </div>
    </div>
  );
}
