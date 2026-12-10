export function ListSkeleton() {
  return (
    <div className="mx-auto max-w-xl px-5 pt-[max(env(safe-area-inset-top),1rem)]" aria-busy="true" aria-label="Loading">
      <div className="h-14" />
      <div className="skeleton mt-2 h-10 w-3/4" />
      <div className="skeleton mt-5 h-6 w-1/2" />
      <div className="mt-10 space-y-3">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-14 w-full" />)}
      </div>
    </div>
  );
}
