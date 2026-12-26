import { useState } from 'react';
import { Anchor, Compass, Lock, Navigation, Ship, Waves, X, Zap } from 'lucide-react';
import { BOAT_DEFS, UNDERWATER_SITES, WORLD_ISLANDS } from '../../game/expansion/expansionData';
import type { UnderwaterSiteId, WorldZoneId } from '../../game/expansion/expansionTypes';
import { useExpansionStore } from '../../stores/expansionStore';
import { useGameStore } from '../../stores/gameStore';

interface WorldMapModalProps {
  onTravel: (zone: WorldZoneId, opts?: { fastTravel?: boolean; siteId?: UnderwaterSiteId }) => void;
  onOpenBoatYard: () => void;
  onClose: () => void;
}

export function WorldMapModal({ onTravel, onOpenBoatYard, onClose }: WorldMapModalProps) {
  const { settings } = useGameStore();
  const isUz = settings.language === 'uz';
  const lang = settings.language;
  const {
    activeZone,
    discoveredZones,
    discoveredSites,
    ownedBoats,
    activeBoatId,
    setActiveBoatId,
    fastTravelEnabled,
  } = useExpansionStore();

  const [selectedZone, setSelectedZone] = useState<WorldZoneId>(activeZone);
  const [selectedSite, setSelectedSite] = useState<UnderwaterSiteId | null>(null);

  const island = WORLD_ISLANDS.find((i) => i.id === selectedZone) || WORLD_ISLANDS[0];
  const isDiscovered = discoveredZones.includes(island.id);
  const isHere = activeZone === island.id && !selectedSite;
  const activeBoat = ownedBoats.find((b) => b.id === activeBoatId) || ownedBoats[0];
  const activeBoatDef = activeBoat ? BOAT_DEFS.find((d) => d.id === activeBoat.type) : null;

  const canSail = !island.requiresBoat || Boolean(activeBoat);
  const canFastTravel = fastTravelEnabled && isDiscovered && !isHere;

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#091824] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0b1d2b] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Compass className="h-6 w-6 text-[#34b5c9]" />
            <div>
              <h2 className="font-display text-lg font-bold">
                {isUz ? 'Dunyo Xaritasi & Sayohat' : 'World Map & Travel'}
              </h2>
              <div className="text-[11px] text-white/65">
                {discoveredZones.length}/{WORLD_ISLANDS.length} {isUz ? 'hudud kashf qilingan' : 'zones discovered'} ·{' '}
                {discoveredSites.length}/{UNDERWATER_SITES.length} {isUz ? 'suv osti joylari' : 'dive sites'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenBoatYard}
              className="flex items-center gap-1.5 rounded-lg border border-[#f4b942]/45 bg-[#f4b942]/15 px-3 py-1.5 text-xs font-semibold text-[#f4b942] hover:bg-[#f4b942]/25 cursor-pointer"
            >
              <Ship className="h-4 w-4" />
              {isUz ? 'Qayiq & Sho‘ng‘ish' : 'Boats & Dive'}
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid flex-1 gap-0 overflow-y-auto md:grid-cols-[1.45fr_1fr]">
          {/* Ocean World Map Canvas */}
          <div className="relative min-h-[340px] overflow-hidden border-b border-white/10 bg-[#0a3650] md:border-b-0 md:border-r">
            {/* Subtle radial depth gradient */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 48% 50%, #156282 0%, #0b3c58 55%, #062134 100%)',
              }}
            />

            {/* Travel Routes SVG */}
            <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
              <line x1="48" y1="52" x2="20" y2="32" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" strokeDasharray="1.5 1.5" />
              <line x1="48" y1="52" x2="62" y2="16" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" strokeDasharray="1.5 1.5" />
              <line x1="48" y1="52" x2="82" y2="62" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" strokeDasharray="1.5 1.5" />
              <line x1="62" y1="16" x2="78" y2="28" stroke="rgba(255,255,255,0.28)" strokeWidth="0.5" strokeDasharray="1.5 1.5" />
              <line x1="48" y1="52" x2="28" y2="76" stroke="rgba(56,189,248,0.45)" strokeWidth="0.5" strokeDasharray="1 1.2" />
            </svg>

            {/* Island Markers */}
            {WORLD_ISLANDS.map((isl) => {
              const disc = discoveredZones.includes(isl.id);
              const sel = selectedZone === isl.id && !selectedSite;
              const current = activeZone === isl.id;
              return (
                <button
                  key={isl.id}
                  onClick={() => {
                    setSelectedZone(isl.id);
                    setSelectedSite(null);
                  }}
                  style={{ left: `${isl.mapPos[0]}%`, top: `${isl.mapPos[1]}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 transition cursor-pointer ${
                    sel ? 'scale-110 z-20' : 'z-10 hover:scale-105'
                  }`}
                >
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-2 shadow-xl ${
                      sel ? 'border-[#f4b942]' : current ? 'border-emerald-300' : 'border-white/50'
                    }`}
                    style={{ backgroundColor: disc ? isl.accentColor : '#334155' }}
                  >
                    {isl.id === 'underwater' ? (
                      <Waves className="h-5 w-5 text-[#081520]" />
                    ) : (
                      <Anchor className="h-5 w-5 text-[#081520]" />
                    )}
                  </div>
                  <span className="rounded bg-[#081520]/90 px-2 py-0.5 text-[10px] font-bold text-white whitespace-nowrap shadow">
                    {isl.name[lang]}
                  </span>
                </button>
              );
            })}

            {/* Underwater Site Sub-markers */}
            {UNDERWATER_SITES.map((st) => {
              const sel = selectedSite === st.id;
              return (
                <button
                  key={st.id}
                  onClick={() => {
                    setSelectedZone('underwater');
                    setSelectedSite(st.id);
                  }}
                  style={{ left: `${st.mapPos[0]}%`, top: `${st.mapPos[1]}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border px-2 py-0.5 text-[9px] font-bold whitespace-nowrap cursor-pointer transition ${
                    sel
                      ? 'border-[#f4b942] bg-[#06b6d4] text-[#081520] scale-110 z-20'
                      : 'border-cyan-300/50 bg-[#083344]/90 text-cyan-100 z-10 hover:bg-cyan-700'
                  }`}
                >
                  {st.name[lang]}
                </button>
              );
            })}
          </div>

          {/* Selected Island / Site Details & Travel Controls */}
          <div className="flex flex-col gap-4 p-5 text-xs">
            {selectedSite ? (
              (() => {
                const st = UNDERWATER_SITES.find((s) => s.id === selectedSite)!;
                return (
                  <div className="flex-1 space-y-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                      {isUz ? 'SUV OSTI HUDUDI' : 'UNDERWATER LOCATION'} · {st.depthM}m
                    </div>
                    <h3 className="font-display text-2xl font-bold">{st.name[lang]}</h3>
                    <p className="text-white/75 leading-relaxed">{st.description[lang]}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {st.resources.map((r) => (
                        <span key={r} className="rounded-md bg-cyan-500/20 px-2 py-1 text-[10px] font-semibold text-cyan-200">
                          {r.replace('_', ' ')}
                        </span>
                      ))}
                    </div>
                    <button
                      onClick={() => onTravel('underwater', { siteId: st.id })}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#06b6d4] py-3 text-sm font-bold text-[#081520] hover:bg-[#22d3ee] cursor-pointer"
                    >
                      <Waves className="h-4 w-4" />
                      {isUz ? 'Sho‘ng‘ishni boshlash' : 'Dive Here'}
                    </button>
                  </div>
                );
              })()
            ) : (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: island.accentColor }}>
                      {island.subtitle[lang]}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        isDiscovered ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-white/60'
                      }`}
                    >
                      {isDiscovered ? (isUz ? 'Kashf qilingan' : 'Discovered') : isUz ? 'Yangi' : 'Unexplored'}
                    </span>
                  </div>
                  <h3 className="font-display text-2xl font-bold">{island.name[lang]}</h3>
                  <p className="text-white/75 leading-relaxed">{island.description[lang]}</p>
                </div>

                <div>
                  <div className="mb-1.5 text-[10px] font-semibold uppercase text-white/60">
                    {isUz ? 'Ichki hududlar' : 'Regions'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {island.subRegions.map((sr) => (
                      <span key={sr.id} className="rounded-md border border-white/10 bg-[#0d2233] px-2 py-1 text-[10px] text-white/85">
                        {sr.name[lang]}
                      </span>
                    ))}
                  </div>
                </div>

                {island.requiresBoat && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase text-white/60">
                      {isUz ? 'Sayohat qayig‘i' : 'Select Boat'}
                    </div>
                    <select
                      value={activeBoatId || ''}
                      onChange={(e) => setActiveBoatId(e.target.value)}
                      className="w-full rounded-lg border border-white/15 bg-[#0d2233] px-3 py-2 text-xs text-white outline-none focus:border-[#f4b942]"
                    >
                      {ownedBoats.map((b) => {
                        const bd = BOAT_DEFS.find((d) => d.id === b.type);
                        return (
                          <option key={b.id} value={b.id}>
                            {b.customization.name} ({bd?.name[lang]})
                          </option>
                        );
                      })}
                    </select>
                    {activeBoatDef && (
                      <div className="text-[10px] text-white/55">
                        {isUz ? 'Tezlik' : 'Speed'}: {activeBoatDef.speed} · {isUz ? 'Sig‘im' : 'Crew'}: {activeBoatDef.passengerCapacity} · ~{island.travelSec}s
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-auto space-y-2 pt-2">
                  {isHere ? (
                    <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/12 py-2.5 text-center font-semibold text-emerald-300">
                      {isUz ? 'Siz hozir shu oroldasiz' : 'You are currently here'}
                    </div>
                  ) : (
                    <>
                      <button
                        disabled={!canSail}
                        onClick={() => onTravel(island.id, { fastTravel: false })}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f4b942] py-3 text-sm font-bold text-[#081520] hover:bg-[#ffc95c] disabled:opacity-45 cursor-pointer"
                      >
                        <Navigation className="h-4 w-4" />
                        {island.id === 'underwater'
                          ? isUz
                            ? 'Suv ostiga tushish'
                            : 'Dive Underwater'
                          : isUz
                            ? 'Qayiq bilan borish'
                            : 'Sail to Island'}
                      </button>
                      <button
                        disabled={!canFastTravel}
                        onClick={() => onTravel(island.id, { fastTravel: true })}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#34b5c9]/45 bg-[#34b5c9]/15 py-2 text-xs font-semibold text-[#7ae6f5] hover:bg-[#34b5c9]/25 disabled:opacity-40 cursor-pointer"
                      >
                        {canFastTravel ? <Zap className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {isUz ? 'Fast Travel (Tez qaytish)' : 'Fast Travel'}
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
