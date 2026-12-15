export default function LoadingSkeleton({ rows = 4, cards = 0 }) {
  return (
    <div className="space-y-6 animate-pulse">
      {cards > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: cards }).map((_, i) => (
            <div key={i} className="card p-5">
              <div className="h-3 w-24 rounded bg-slate-200" />
              <div className="mt-3 h-7 w-16 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-32 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}
      <div className="card p-5 space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-10 w-full rounded-lg bg-slate-100" />
        ))}
      </div>
    </div>
  );
}
