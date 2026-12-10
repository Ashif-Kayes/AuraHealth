export default function GlobalLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
      <div className="fixed top-0 left-0 right-0 z-[100] h-1 overflow-hidden pointer-events-none">
        <div className="h-full w-full bg-gradient-to-r from-teal-400 via-cyan-300 to-emerald-400 animate-pulse shadow-lg shadow-cyan-400/70" />
      </div>
      <div className="h-28 rounded-3xl bg-slate-900/60 border border-white/10 animate-pulse" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="h-44 rounded-2xl bg-slate-900/50 border border-white/10 animate-pulse" />
        <div className="h-44 rounded-2xl bg-slate-900/50 border border-white/10 animate-pulse" />
      </div>
    </div>
  );
}
