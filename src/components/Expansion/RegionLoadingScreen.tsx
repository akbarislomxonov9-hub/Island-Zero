import { Compass } from 'lucide-react';
import { useExpansionStore } from '../../stores/expansionStore';

export function RegionLoadingScreen() {
  const travel = useExpansionStore((s) => s.travelState);
  if (!travel || !travel.active) return null;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#061826] px-6 text-center text-white">
      <div className="mb-3 flex items-center gap-2 text-[#f4b942]">
        <Compass className="h-6 w-6" />
        <span className="font-mono text-xs tracking-[0.26em]">ISLAND ZERO</span>
      </div>
      <h2 className="font-display text-3xl font-extrabold tracking-wide sm:text-4xl">
        {travel.label}
      </h2>
      <div className="mt-6 h-2 w-72 max-w-[85vw] overflow-hidden rounded-full bg-white/15">
        <div
          className="h-full rounded-full bg-[#34b5c9] transition-all duration-150"
          style={{ width: `${Math.min(100, Math.round(travel.progress * 100))}%` }}
        />
      </div>
      <p className="mt-4 max-w-md text-xs text-white/70">{travel.tip}</p>
    </div>
  );
}
