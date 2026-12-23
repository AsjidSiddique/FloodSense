export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl animate-pulse space-y-4 px-4 py-6" role="status" aria-label="Loading">
      <div className="h-8 w-56 rounded-xl bg-slate-200/70" />
      <div className="grid gap-4 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-28 rounded-2xl bg-slate-200/70" />)}</div>
      <div className="h-64 rounded-2xl bg-slate-200/70" />
    </div>
  );
}
