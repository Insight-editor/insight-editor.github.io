export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse">
      <div className="h-10 w-52 bg-panel" />
      <div className="mt-12 space-y-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 bg-raise" />)}</div>
    </div>
  );
}
