import { Activity } from 'lucide-react';

export default function GlobalLoading() {
  return (
    <div className="min-h-[65vh] w-full flex flex-col items-center justify-center gap-3 px-4 animate-fade-in">
      <div className="fixed top-0 left-0 right-0 z-[100] h-1 overflow-hidden pointer-events-none">
        <div className="h-full w-full bg-gradient-to-r from-teal-400 via-cyan-300 to-emerald-400 animate-pulse shadow-lg shadow-cyan-400/70" />
      </div>
      <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400">
        <Activity className="w-6 h-6 animate-spin" />
      </div>
      <p className="text-xs font-semibold text-slate-400 tracking-wide">
        Loading AuraHealth...
      </p>
    </div>
  );
}
