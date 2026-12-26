import { ArrowDown, ArrowUp, LogOut, Ship, Waves } from 'lucide-react';
import { getIslandById } from '../../game/expansion/expansionData';
import { useExpansionStore } from '../../stores/expansionStore';
import { useGameStore } from '../../stores/gameStore';

interface UnderwaterHUDProps {
  onDisembarkBoat: () => void;
  onVerticalSwim: (dir: -1 | 0 | 1) => void;
  onSurface: () => void;
}

export function UnderwaterHUD({ onDisembarkBoat, onVerticalSwim, onSurface }: UnderwaterHUDProps) {
  const { settings } = useGameStore();
  const isUz = settings.language === 'uz';
  const lang = settings.language;
  const { activeZone, pilotingBoat, boatSpeed, isUnderwater, oxygen, maxOxygen, depthM, divingGear } =
    useExpansionStore();

  const zone = getIslandById(activeZone);
  const oxPct = Math.max(0, Math.min(100, Math.round((oxygen / Math.max(1, maxOxygen)) * 100)));
  const lowOx = oxPct < 28;

  return (
    <div className="pointer-events-none absolute inset-0 z-25">
      {/* Subtle underwater blue veil tint */}
      {(isUnderwater || activeZone === 'underwater') && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at center, rgba(6,182,212,0.06) 0%, rgba(4,44,68,0.42) 100%)',
          }}
        />
      )}

      {/* Active World Zone compact pill (only on non-main islands so main HUD stays pure) */}
      {activeZone !== 'main_island' && (
        <div
          className="pointer-events-none absolute left-1/2 top-14 -translate-x-1/2 rounded-xl border bg-[#091824]/88 px-3.5 py-1 text-xs font-bold text-white shadow-lg"
          style={{ borderColor: zone.accentColor }}
        >
          {zone.name[lang]}
        </div>
      )}

      {/* Underwater Oxygen Bar & Depth */}
      {(isUnderwater || activeZone === 'underwater') && (
        <>
          <div className="pointer-events-auto absolute left-1/2 bottom-28 flex -translate-x-1/2 flex-col items-center gap-1.5 rounded-2xl border border-cyan-400/40 bg-[#042436]/90 px-4 py-2.5 text-xs text-white shadow-2xl">
            <div className="flex w-52 items-center justify-between text-[11px]">
              <span className={`flex items-center gap-1 font-bold ${lowOx ? 'text-rose-400' : 'text-cyan-200'}`}>
                <Waves className="h-3.5 w-3.5" />
                {isUz ? 'Kislorod (O₂)' : 'Oxygen'}
              </span>
              <span className="font-mono text-white/85">
                {Math.round(oxygen)} / {maxOxygen} · {depthM.toFixed(0)}m
              </span>
            </div>
            <div className="h-2.5 w-52 overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${oxPct}%`,
                  backgroundColor: lowOx ? '#f87171' : '#22d3ee',
                }}
              />
            </div>
            {lowOx && (
              <div className="text-[10px] font-bold text-rose-300">
                {isUz ? 'Havo tugamoqda! Yuqoriga chiqing!' : 'Low oxygen! Swim up!'}
              </div>
            )}
            <div className="flex items-center gap-2 pt-0.5 text-[10px] text-white/65">
              <span>Space ↑ / Ctrl ↓</span>
              {divingGear.length > 0 && <span>· {divingGear.length} gear</span>}
              <button
                onClick={onSurface}
                className="ml-1 rounded bg-cyan-500/25 px-2 py-0.5 font-semibold text-cyan-200 hover:bg-cyan-500/40 cursor-pointer"
              >
                {isUz ? 'Yuzaga' : 'Surface'}
              </button>
            </div>
          </div>

          {/* Mobile Vertical Swim Controls */}
          <div className="pointer-events-auto absolute right-4 bottom-44 flex flex-col gap-2 md:hidden">
            <button
              onTouchStart={() => onVerticalSwim(1)}
              onTouchEnd={() => onVerticalSwim(0)}
              onMouseDown={() => onVerticalSwim(1)}
              onMouseUp={() => onVerticalSwim(0)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-cyan-300/50 bg-[#083344]/90 text-white cursor-pointer"
              aria-label="Swim Up"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <button
              onTouchStart={() => onVerticalSwim(-1)}
              onTouchEnd={() => onVerticalSwim(0)}
              onMouseDown={() => onVerticalSwim(-1)}
              onMouseUp={() => onVerticalSwim(0)}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-cyan-300/50 bg-[#083344]/90 text-white cursor-pointer"
              aria-label="Swim Down"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
          </div>
        </>
      )}

      {/* Boat Pilot HUD */}
      {pilotingBoat && (
        <div className="pointer-events-auto absolute left-1/2 bottom-28 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-[#f4b942]/45 bg-[#091824]/92 px-4 py-2.5 text-xs text-white shadow-2xl">
          <Ship className="h-5 w-5 text-[#f4b942]" />
          <div>
            <div className="font-bold text-[#f4b942]">
              {isUz ? 'Qayiq boshqaruvi' : 'Piloting Boat'} · {Math.round(Math.abs(boatSpeed))} kt
            </div>
            <div className="text-[10px] text-white/65">W/A/S/D · Space {isUz ? 'tezlik' : 'boost'} · E {isUz ? 'tushish' : 'exit'}</div>
          </div>
          <button
            onClick={onDisembarkBoat}
            className="flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 font-semibold hover:bg-white/25 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {isUz ? 'Tushish' : 'Exit'}
          </button>
        </div>
      )}
    </div>
  );
}
