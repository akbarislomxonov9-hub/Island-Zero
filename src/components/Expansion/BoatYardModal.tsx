import { useState } from 'react';
import { Anchor, Check, Package, ScrollText, Ship, Waves, Wrench, X } from 'lucide-react';
import {
  BOAT_DEFS,
  DIVING_GEAR_DEFS,
  EXPANSION_QUESTS,
  EXPANSION_RESOURCES,
} from '../../game/expansion/expansionData';
import type { ExpansionResourceId } from '../../game/expansion/expansionTypes';
import { useExpansionStore } from '../../stores/expansionStore';
import { useGameStore } from '../../stores/gameStore';

type Tab = 'boats' | 'dive' | 'cargo' | 'quests';

interface BoatYardModalProps {
  onSpawnActiveBoat: () => void;
  onClose: () => void;
}

const HULL_COLORS = ['#a16236', '#e06c4d', '#1f6f8b', '#2ea87e', '#8f7cf5', '#f4b942'];

export function BoatYardModal({ onSpawnActiveBoat, onClose }: BoatYardModalProps) {
  const { settings } = useGameStore();
  const isUz = settings.language === 'uz';
  const lang = settings.language;
  const {
    ownedBoats,
    activeBoatId,
    setActiveBoatId,
    craftBoat,
    customizeBoat,
    divingGear,
    craftDivingGear,
    resources,
    completedQuests,
    questProgress,
    canAffordCost,
  } = useExpansionStore();

  const [tab, setTab] = useState<Tab>('boats');
  const [msg, setMsg] = useState<string | null>(null);
  const activeBoat = ownedBoats.find((b) => b.id === activeBoatId) || ownedBoats[0];
  const [nameInput, setNameInput] = useState(activeBoat?.customization.name || '');

  const flash = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(null), 2400);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-3 sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#091824] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#0b1d2b] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Ship className="h-6 w-6 text-[#f4b942]" />
            <h2 className="font-display text-lg font-bold">
              {isUz ? 'Qayiqsozlik & Sho‘ng‘ish Jihozlari' : 'Shipyard & Diving Gear'}
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-white/10 bg-[#081520] px-4 py-2 overflow-x-auto">
          {(
            [
              ['boats', isUz ? 'Qayiqlar' : 'Boats', <Ship key="b" className="h-3.5 w-3.5" />],
              ['dive', isUz ? 'Sho‘ng‘ish' : 'Diving Gear', <Waves key="d" className="h-3.5 w-3.5" />],
              ['cargo', isUz ? 'Yangi Resurslar' : 'Resources', <Package key="c" className="h-3.5 w-3.5" />],
              ['quests', isUz ? 'Sarguzasht Questlar' : 'Expansion Quests', <ScrollText key="q" className="h-3.5 w-3.5" />],
            ] as [Tab, string, React.ReactNode][]
          ).map(([id, label, icon]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                tab === id ? 'bg-[#f4b942] text-[#081520]' : 'text-white/70 hover:bg-white/10'
              }`}
            >
              {icon}
              {label}
            </button>
          ))}
        </div>

        {msg && (
          <div className="mx-5 mt-3 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs text-emerald-200">
            {msg}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {/* BOATS */}
          {tab === 'boats' && (
            <div className="space-y-5">
              {/* Active boat customizer */}
              {activeBoat && (
                <div className="rounded-2xl border border-[#34b5c9]/35 bg-[#0d2233] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-display text-sm font-bold text-[#7ae6f5]">
                      {isUz ? 'Faol qayiqni sozlash' : 'Customize Active Boat'}
                    </div>
                    <button
                      onClick={() => {
                        onSpawnActiveBoat();
                        onClose();
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-[#34b5c9] px-3 py-1.5 font-bold text-[#081520] cursor-pointer"
                    >
                      <Anchor className="h-3.5 w-3.5" />
                      {isUz ? 'Qayiqqa chiqish' : 'Board Boat'}
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="flex gap-2">
                      <input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        maxLength={24}
                        placeholder={activeBoat.customization.name}
                        className="flex-1 rounded-lg border border-white/15 bg-[#081520] px-2.5 py-1.5 text-white"
                      />
                      <button
                        onClick={() => {
                          customizeBoat(activeBoat.id, { name: nameInput.trim() || activeBoat.customization.name });
                          flash(isUz ? 'Qayiq nomi saqlandi' : 'Name saved');
                        }}
                        className="rounded-lg bg-[#f4b942] px-3 font-bold text-[#081520] cursor-pointer"
                      >
                        OK
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-white/60">{isUz ? 'Rang:' : 'Hull:'}</span>
                      {HULL_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => customizeBoat(activeBoat.id, { hullColor: c })}
                          className={`h-6 w-6 rounded-full border-2 cursor-pointer ${
                            activeBoat.customization.hullColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {ownedBoats.map((b) => (
                      <button
                        key={b.id}
                        onClick={() => {
                          setActiveBoatId(b.id);
                          setNameInput(b.customization.name);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          b.id === activeBoat.id ? 'bg-[#f4b942] text-[#081520]' : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {b.customization.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Craft new boats */}
              <div className="grid gap-3 sm:grid-cols-2">
                {BOAT_DEFS.map((b) => {
                  const afford = canAffordCost(b.cost);
                  return (
                    <div key={b.id} className="rounded-xl border border-white/12 bg-[#0d2233] p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-bold">{b.name[lang]}</span>
                        <span className="text-[10px] text-[#7ae6f5]">
                          {isUz ? 'Tezlik' : 'Spd'} {b.speed} · {b.passengerCapacity}x
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70">{b.description[lang]}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {b.cost.map((c) => (
                          <span key={c.itemId} className="rounded bg-[#081520] px-2 py-0.5 text-[10px] text-white/80">
                            {c.isExpansion ? EXPANSION_RESOURCES[c.itemId as ExpansionResourceId]?.name[lang] : c.itemId}: {c.amount}
                          </span>
                        ))}
                      </div>
                      <button
                        disabled={!afford}
                        onClick={() => {
                          const r = craftBoat(b.id);
                          flash(r.ok ? `${b.name[lang]} yasandi!` : r.error || 'Error');
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#f4b942] py-2 font-bold text-[#081520] disabled:bg-white/10 disabled:text-white/40 cursor-pointer"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        {isUz ? 'Yasash' : 'Craft Boat'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DIVING GEAR */}
          {tab === 'dive' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {DIVING_GEAR_DEFS.map((g) => {
                const owned = divingGear.includes(g.id);
                const afford = canAffordCost(g.cost);
                return (
                  <div key={g.id} className="rounded-xl border border-white/12 bg-[#0d2233] p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold text-cyan-200">{g.name[lang]}</span>
                      {owned && <Check className="h-4 w-4 text-emerald-400" />}
                    </div>
                    <p className="text-[11px] text-white/70">{g.description[lang]}</p>
                    <div className="text-[10px] text-emerald-300 font-semibold">
                      +{g.oxygenBonus} O₂
                      {g.swimSpeedBonus > 0 ? ` · +${g.swimSpeedBonus} spd` : ''}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {g.cost.map((c) => (
                        <span key={c.itemId} className="rounded bg-[#081520] px-2 py-0.5 text-[10px] text-white/80">
                          {c.isExpansion ? EXPANSION_RESOURCES[c.itemId as ExpansionResourceId]?.name[lang] : c.itemId}: {c.amount}
                        </span>
                      ))}
                    </div>
                    <button
                      disabled={owned || !afford}
                      onClick={() => {
                        const r = craftDivingGear(g.id);
                        flash(r.ok ? `${g.name[lang]} tayyor!` : r.error || 'Error');
                      }}
                      className="w-full rounded-lg bg-[#06b6d4] py-2 font-bold text-[#081520] disabled:bg-white/10 disabled:text-white/40 cursor-pointer"
                    >
                      {owned ? (isUz ? 'Mavjud' : 'Owned') : isUz ? 'Tayyorlash' : 'Craft Gear'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* EXPANSION RESOURCES */}
          {tab === 'cargo' && (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {Object.values(EXPANSION_RESOURCES).map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d2233] p-3">
                  <div className="flex items-center gap-2">
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: r.color }} />
                    <div>
                      <div className="font-semibold">{r.name[lang]}</div>
                      <div className="text-[10px] text-white/50">{r.zone.replace('_', ' ')}</div>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#f4b942]">{resources[r.id] || 0}</span>
                </div>
              ))}
            </div>
          )}

          {/* 15 EXPANSION QUESTS */}
          {tab === 'quests' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {EXPANSION_QUESTS.map((q) => {
                const done = completedQuests.includes(q.id);
                const prog = questProgress[q.id] || 0;
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3.5 ${
                      done ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 bg-[#0d2233]'
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{q.title[lang]}</span>
                      <span className="text-[10px] uppercase text-[#7ae6f5]">{q.zone.replace('_', ' ')}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-white/70">{q.description[lang]}</p>
                    <div className="mt-2 flex items-center justify-between text-[10px]">
                      <span className={done ? 'font-bold text-emerald-300' : 'text-white/60'}>
                        {done ? (isUz ? '✓ Bajarildi' : '✓ Completed') : `${prog} / ${q.targetCount}`}
                      </span>
                      <span className="text-[#f4b942] font-semibold">
                        +{q.xpReward} XP · +{q.coinReward}🪙
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
