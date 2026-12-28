import { useState } from 'react';
import {
  Anchor,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Package,
  ScrollText,
  Ship,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import { ITEMS } from '../../game/data';
import {
  BOAT_DEFS,
  DIVING_GEAR_DEFS,
  EXPANSION_QUESTS,
  EXPANSION_RESOURCES,
} from '../../game/expansion/expansionData';
import type { ExpansionResourceId } from '../../game/expansion/expansionTypes';
import type { ItemId } from '../../game/types';
import { useExpansionStore } from '../../stores/expansionStore';
import { useGameStore } from '../../stores/gameStore';

type Tab = 'boats' | 'dive' | 'cargo' | 'quests';

interface BoatYardModalProps {
  onSpawnActiveBoat: () => void;
  onRefreshMooredBoat?: () => void;
  onClose: () => void;
}

const HULL_COLORS = ['#a16236', '#e06c4d', '#1f6f8b', '#2ea87e', '#8f7cf5', '#f4b942'];
const SAIL_COLORS = ['#f8fafc', '#fef08a', '#bae6fd', '#fbcfe8', '#bbf7d0'];
const FLAG_COLORS = ['#f4b942', '#ef4444', '#38bdf8', '#10b981', '#a855f7'];

export function BoatYardModal({
  onSpawnActiveBoat,
  onRefreshMooredBoat,
  onClose,
}: BoatYardModalProps) {
  const { settings, inventory, countItem, addItem, removeItem } = useGameStore();
  const isUz = settings.language === 'uz';
  const lang = settings.language;
  const {
    ownedBoats,
    activeBoatId,
    setActiveBoatId,
    craftBoat,
    customizeBoat,
    transferBoatStorage,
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

  const applyCustom = (patch: Parameters<typeof customizeBoat>[1], note: string) => {
    if (!activeBoat) return;
    customizeBoat(activeBoat.id, patch);
    onRefreshMooredBoat?.();
    flash(note);
  };

  const renderCostChip = (c: { itemId: string; amount: number; isExpansion?: boolean }) => {
    const owned = c.isExpansion
      ? resources[c.itemId as ExpansionResourceId] || 0
      : countItem(c.itemId as ItemId);
    const label = c.isExpansion
      ? EXPANSION_RESOURCES[c.itemId as ExpansionResourceId]?.name[lang] || c.itemId
      : ITEMS[c.itemId as ItemId]?.name[lang] || c.itemId;
    const ok = owned >= c.amount;
    return (
      <span
        key={c.itemId}
        className={`rounded border px-2 py-0.5 text-[10px] font-medium ${
          ok
            ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-200'
            : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
        }`}
      >
        {label}: {owned}/{c.amount}
      </span>
    );
  };

  const depositToBoat = (itemId: ItemId) => {
    if (!activeBoat) return;
    if (countItem(itemId) <= 0) return;
    removeItem(itemId, 1);
    transferBoatStorage(activeBoat.id, itemId, 1);
    flash(isUz ? `Qayiq omboriga qo‘yildi: ${ITEMS[itemId]?.name[lang]}` : `Stored 1 ${ITEMS[itemId]?.name[lang]}`);
  };

  const withdrawFromBoat = (itemId: string) => {
    if (!activeBoat) return;
    const added = addItem(itemId as ItemId, 1);
    if (added <= 0) {
      flash(isUz ? 'Inventar to‘lgan!' : 'Inventory full!');
      return;
    }
    transferBoatStorage(activeBoat.id, itemId, -1);
    flash(isUz ? `Inventarga olindi: ${ITEMS[itemId as ItemId]?.name[lang]}` : `Retrieved 1 ${ITEMS[itemId as ItemId]?.name[lang]}`);
  };

  const invItems = inventory.filter((s): s is NonNullable<typeof s> => Boolean(s && s.quantity > 0));
  const boatEntries = activeBoat ? Object.entries(activeBoat.storage || {}).filter(([, q]) => q > 0) : [];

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
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 border-b border-white/10 bg-[#081520] px-4 py-2 overflow-x-auto">
          {(
            [
              ['boats', isUz ? 'Qayiqlar' : 'Boats', <Ship key="b" className="h-3.5 w-3.5" />],
              ['dive', isUz ? 'Sho‘ng‘ish' : 'Diving Gear', <Waves key="d" className="h-3.5 w-3.5" />],
              ['cargo', isUz ? 'Ombor & Resurslar' : 'Cargo & Resources', <Package key="c" className="h-3.5 w-3.5" />],
              ['quests', isUz ? `Questlar (${completedQuests.length}/${EXPANSION_QUESTS.length})` : `Quests (${completedQuests.length}/${EXPANSION_QUESTS.length})`, <ScrollText key="q" className="h-3.5 w-3.5" />],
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
                      className="flex items-center gap-1.5 rounded-lg bg-[#34b5c9] px-3 py-1.5 font-bold text-[#081520] hover:bg-[#5ecce0] cursor-pointer"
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
                        onClick={() =>
                          applyCustom(
                            { name: nameInput.trim() || activeBoat.customization.name },
                            isUz ? 'Qayiq nomi saqlandi' : 'Name saved'
                          )
                        }
                        className="rounded-lg bg-[#f4b942] px-3 font-bold text-[#081520] cursor-pointer"
                      >
                        OK
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-white/60">{isUz ? 'Korpus:' : 'Hull:'}</span>
                      {HULL_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyCustom({ hullColor: c }, isUz ? 'Rang yangilandi' : 'Hull updated')}
                          className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                            activeBoat.customization.hullColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-white/60">{isUz ? 'Yelkan:' : 'Sail:'}</span>
                      {SAIL_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyCustom({ sailColor: c }, isUz ? 'Yelkan rangi saqlandi' : 'Sail updated')}
                          className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                            activeBoat.customization.sailColor === c ? 'border-[#f4b942] scale-110' : 'border-white/15'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-12 text-white/60">{isUz ? 'Bayroq:' : 'Flag:'}</span>
                      {FLAG_COLORS.map((c) => (
                        <button
                          key={c}
                          onClick={() => applyCustom({ flagColor: c }, isUz ? 'Bayroq rangi saqlandi' : 'Flag updated')}
                          className={`h-5 w-5 rounded-full border-2 cursor-pointer ${
                            activeBoat.customization.flagColor === c ? 'border-white scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {ownedBoats.map((b) => (
                        <button
                          key={b.id}
                          onClick={() => {
                            setActiveBoatId(b.id);
                            setNameInput(b.customization.name);
                            onRefreshMooredBoat?.();
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                            b.id === activeBoat.id ? 'bg-[#f4b942] text-[#081520]' : 'bg-white/10 text-white/80'
                          }`}
                        >
                          {b.customization.name}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1">
                      {(['lantern', 'compass', 'none'] as const).map((decor) => (
                        <button
                          key={decor}
                          onClick={() =>
                            applyCustom(
                              { decor },
                              isUz ? 'Bezak yangilandi' : 'Decor updated'
                            )
                          }
                          className={`rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer ${
                            activeBoat.customization.decor === decor
                              ? 'bg-[#34b5c9] text-[#081520]'
                              : 'bg-white/10 text-white/70'
                          }`}
                        >
                          {decor === 'lantern'
                            ? isUz
                              ? 'Fonus'
                              : 'Lantern'
                            : decor === 'compass'
                              ? isUz
                                ? 'Kompas'
                                : 'Compass'
                              : isUz
                                ? 'Yo‘q'
                                : 'None'}
                        </button>
                      ))}
                    </div>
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
                      <div className="flex flex-wrap gap-1.5">{b.cost.map(renderCostChip)}</div>
                      <button
                        disabled={!afford}
                        onClick={() => {
                          const r = craftBoat(b.id);
                          if (r.ok) {
                            onRefreshMooredBoat?.();
                            flash(`${b.name[lang]} ${isUz ? 'yasandi!' : 'crafted!'}`);
                          } else {
                            flash(r.error || 'Error');
                          }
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
                      {g.swimSpeedBonus > 0 ? ` · +${g.swimSpeedBonus} ${isUz ? 'tezlik' : 'spd'}` : ''}
                      {g.id === 'underwater_light' ? (isUz ? ' · Suv osti chirog‘i' : ' · Headlamp') : ''}
                    </div>
                    <div className="flex flex-wrap gap-1.5">{g.cost.map(renderCostChip)}</div>
                    <button
                      disabled={owned || !afford}
                      onClick={() => {
                        const r = craftDivingGear(g.id);
                        flash(r.ok ? `${g.name[lang]} ${isUz ? 'tayyor!' : 'ready!'}` : r.error || 'Error');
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

          {/* CARGO STORAGE & EXPANSION RESOURCES */}
          {tab === 'cargo' && (
            <div className="space-y-5">
              {activeBoat && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/12 bg-[#0d2233] p-3.5 space-y-2">
                    <div className="font-semibold text-[#7ae6f5]">
                      {isUz ? `Inventardan → ${activeBoat.customization.name}` : `Inventory → ${activeBoat.customization.name}`}
                    </div>
                    {invItems.length === 0 ? (
                      <div className="text-[11px] text-white/45">{isUz ? 'Inventar bo‘sh' : 'Inventory empty'}</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {invItems.map((slot) => (
                          <button
                            key={slot.itemId}
                            onClick={() => depositToBoat(slot.itemId)}
                            className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#081520] px-2.5 py-1 text-[11px] hover:border-[#34b5c9] cursor-pointer"
                          >
                            <ArrowUpRight className="h-3 w-3 text-[#34b5c9]" />
                            {ITEMS[slot.itemId]?.name[lang] || slot.itemId} ({slot.quantity})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="rounded-xl border border-white/12 bg-[#0d2233] p-3.5 space-y-2">
                    <div className="font-semibold text-[#f4b942]">
                      {isUz ? `${activeBoat.customization.name} ombori` : `${activeBoat.customization.name} Cargo`}
                    </div>
                    {boatEntries.length === 0 ? (
                      <div className="text-[11px] text-white/45">{isUz ? 'Qayiq ombori bo‘sh' : 'Boat cargo empty'}</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {boatEntries.map(([itemId, qty]) => (
                          <button
                            key={itemId}
                            onClick={() => withdrawFromBoat(itemId)}
                            className="flex items-center gap-1 rounded-lg border border-[#f4b942]/30 bg-[#081520] px-2.5 py-1 text-[11px] hover:border-[#f4b942] cursor-pointer"
                          >
                            <ArrowDownLeft className="h-3 w-3 text-[#f4b942]" />
                            {ITEMS[itemId as ItemId]?.name[lang] || itemId} ({qty})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 text-[11px] font-semibold text-white/60">
                  {isUz ? 'Yangi Orol Resurslari (16)' : 'Biome Resources (16)'}
                </div>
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
              </div>
            </div>
          )}

          {/* 15 EXPANSION QUESTS */}
          {tab === 'quests' && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {EXPANSION_QUESTS.map((q) => {
                const done = completedQuests.includes(q.id);
                const prog = questProgress[q.id] || 0;
                const pct = Math.min(100, Math.round((prog / Math.max(1, q.targetCount)) * 100));
                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      done ? 'border-emerald-500/40 bg-emerald-500/10' : 'border-white/10 bg-[#0d2233]'
                    }`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold">{q.title[lang]}</span>
                      <span className="text-[10px] uppercase text-[#7ae6f5]">{q.zone.replace('_', ' ')}</span>
                    </div>
                    <p className="text-[11px] text-white/70">{q.description[lang]}</p>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full ${done ? 'bg-emerald-400' : 'bg-[#f4b942]'}`}
                        style={{ width: `${done ? 100 : pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px]">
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
