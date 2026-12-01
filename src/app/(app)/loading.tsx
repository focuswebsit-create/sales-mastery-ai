export default function Loading() {
  return (
    <div aria-busy="true" aria-label="טוען" className="animate-pulse">
      <div className="h-9 w-64 rounded-lg bg-surface-2" />
      <div className="h-4 w-96 max-w-full rounded bg-surface-2 mt-3" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mt-8">
        <div className="h-56 rounded-[18px] bg-surface-2 lg:col-span-2" />
        <div className="h-56 rounded-[18px] bg-surface-2" />
        <div className="h-40 rounded-[18px] bg-surface-2 lg:col-span-3" />
      </div>
    </div>
  );
}
