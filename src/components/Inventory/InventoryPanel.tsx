import { useState } from 'react';
import { Backpack, Scissors, Trash2, X } from 'lucide-react';
import { INVENTORY_CAPACITY, ITEMS, UI_TEXT } from '../../game/data';
import { getCategoryLabel, getConsumeSummary } from '../../game/items/itemDatabase';
import type { ItemCategory, ItemId } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';
import { ItemIcon } from '../ItemIcon';

interface InventoryPanelProps {
  onUseItem: (itemId: ItemId) => void;
  onDropSlot: (index: number) => void;
  onClose: () => void;
}

export function InventoryPanel({ onUseItem, onDropSlot, onClose }: InventoryPanelProps) {
  const {
    inventory,
    settings,
    customization,
    swapInventorySlots,
    splitInventorySlot,
    pushToast,
  } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];

  const [category, setCategory] = useState<'all' | ItemCategory>('all');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);
  const [movingFrom, setMovingFrom] = useState<number | null>(null);

  const usedCount = inventory.filter(Boolean).length;
  const totalItems = inventory.reduce((sum, s) => sum + (s ? s.quantity : 0), 0);
  const capacityPct = Math.round((usedCount / INVENTORY_CAPACITY) * 100);
  const selectedSlot = selectedIdx !== null ? inventory[selectedIdx] : null;
  const selectedDef = selectedSlot ? ITEMS[selectedSlot.itemId] : null;
  const consumeStats = selectedSlot ? getConsumeSummary(selectedSlot.itemId, lang) : [];

  const categories: { id: 'all' | ItemCategory; label: string }[] = [
    { id: 'all', label: t.catAll },
    { id: 'resources', label: t.catResources },
    { id: 'food', label: t.catFood },
    { id: 'materials', label: t.catMaterials },
    { id: 'tools', label: t.catTools },
    { id: 'special', label: t.catSpecial },
  ];

  const backpackLabel =
    customization.backpackStyle === 'expedition'
      ? lang === 'uz' ? 'Ekspeditsiya ryukzagi' : 'Expedition pack'
      : customization.backpackStyle === 'canvas'
        ? lang === 'uz' ? 'Klassik mato ryukzak' : 'Canvas pack'
        : lang === 'uz' ? 'Ixcham ryukzak' : 'Compact pack';

  const handleSlotClick = (idx: number) => {
    if (movingFrom !== null && movingFrom !== idx) {
      swapInventorySlots(movingFrom, idx);
      setMovingFrom(null);
      setSelectedIdx(idx);
      return;
    }
    setSelectedIdx(idx);
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl border border-white/15 bg-[#091824]/96 p-4 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Backpack className="h-5 w-5 text-[#f4b942]" />
            <h2 className="font-display text-xl font-bold text-white">{t.inventory}</h2>
            <span className="text-xs text-white/55 tabular-nums">
              {usedCount}/{INVENTORY_CAPACITY}
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 transition hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="mb-4 flex flex-wrap gap-1.5">
          {categories.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                category === c.id
                  ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                  : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* 3-Column Layout: Left Character / Center Grid / Right Details */}
        <div className="game-scroll grid grid-cols-1 gap-4 overflow-y-auto lg:grid-cols-[200px_1fr_240px]">
          {/* LEFT PANEL: Character Preview & Backpack Info */}
          <div className="flex flex-col items-center rounded-xl border border-white/10 bg-[#0d2030] p-4 text-center">
            <div className="relative mb-3 flex h-28 w-24 items-center justify-center rounded-xl bg-[#0b2a3c]">
              <svg viewBox="0 0 80 96" className="h-24 w-20">
                {/* Backpack */}
                <rect x="16" y="34" width="48" height="32" rx="7" fill="#6e482b" />
                {/* Torso */}
                <rect x="23" y="38" width="34" height="34" rx="10" fill={customization.outfitColor} />
                {/* Belt */}
                <rect x="23" y="60" width="34" height="6" fill="#4a3121" />
                <rect x="35" y="59" width="10" height="8" rx="1.5" fill="#d8a24a" />
                {/* Legs */}
                <rect x="27" y="72" width="11" height="18" rx="4" fill="#394652" />
                <rect x="42" y="72" width="11" height="18" rx="4" fill="#394652" />
                {/* Head */}
                <circle cx="40" cy="24" r="15" fill={customization.skinTone} />
                {/* Hair */}
                <path d="M25 22 C25 9, 55 9, 55 22 Z" fill={customization.hairColor} />
                {customization.hairStyle === 'explorer' && (
                  <>
                    <ellipse cx="40" cy="14" rx="22" ry="4" fill="#6e482b" />
                    <rect x="29" y="6" width="22" height="9" rx="3" fill="#6e482b" />
                  </>
                )}
                {/* Eyes & Smile */}
                <circle cx="34.5" cy="24.5" r="2.2" fill="#1b1d24" />
                <circle cx="45.5" cy="24.5" r="2.2" fill="#1b1d24" />
                <path d="M36 30 Q40 33.5 44 30" stroke="#9e4747" strokeWidth="2" fill="none" strokeLinecap="round" />
              </svg>
            </div>

            <div className="font-display text-base font-bold text-white">{customization.name}</div>
            <div className="mt-0.5 text-[11px] text-white/55">{backpackLabel}</div>

            <div className="mt-4 w-full space-y-2 border-t border-white/10 pt-3 text-left text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-white/60">{t.capacity}</span>
                <span className="font-mono font-semibold text-white tabular-nums">
                  {usedCount}/{INVENTORY_CAPACITY}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${capacityPct}%`,
                    backgroundColor: capacityPct >= 90 ? '#ef4444' : '#34b5c9',
                  }}
                />
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-white/60">{t.itemsCount}</span>
                <span className="font-mono font-semibold text-[#f4b942] tabular-nums">{totalItems}</span>
              </div>
            </div>
          </div>

          {/* CENTER: 24-Slot Grid */}
          <div className="grid grid-cols-6 gap-2 content-start">
            {inventory.map((slot, idx) => {
              const hiddenByFilter =
                category !== 'all' && slot && ITEMS[slot.itemId].category !== category;
              const isSelected = selectedIdx === idx;
              const isMoving = movingFrom === idx;
              const isHotbar = idx < 8;
              return (
                <button
                  key={idx}
                  onClick={() => handleSlotClick(idx)}
                  className={`relative flex aspect-square flex-col items-center justify-center rounded-xl border transition cursor-pointer ${
                    isMoving
                      ? 'border-[#34d399] bg-[#34d399]/20'
                      : isSelected
                        ? 'border-[#f4b942] bg-[#f4b942]/18'
                        : 'border-white/10 bg-[#0e2233] hover:border-white/28'
                  } ${hiddenByFilter ? 'opacity-25' : ''}`}
                >
                  {isHotbar && (
                    <span className="absolute top-1 left-1.5 font-mono text-[9px] text-white/40">
                      {idx + 1}
                    </span>
                  )}
                  {slot && (
                    <>
                      <ItemIcon itemId={slot.itemId} className="h-6 w-6" />
                      <span className="absolute right-1.5 bottom-1 font-mono text-[10px] font-bold text-white tabular-nums">
                        {slot.quantity}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {/* RIGHT PANEL: Selected Item Details & Actions */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0d2030] p-4">
            {selectedDef && selectedSlot && selectedIdx !== null ? (
              <>
                <div>
                  <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-xl bg-white/8">
                    <ItemIcon itemId={selectedSlot.itemId} className="h-8 w-8" />
                  </div>
                  <div className="text-[11px] font-medium text-[#34b5c9]">
                    {getCategoryLabel(selectedDef.category, lang)}
                  </div>
                  <h3 className="mt-0.5 font-display text-lg font-bold text-white">
                    {selectedDef.name[lang]}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/65">
                    {selectedDef.description[lang]}
                  </p>

                  {consumeStats.length > 0 && (
                    <div className="mt-3 space-y-1 border-t border-white/10 pt-2.5 text-[11px] text-[#86efac]">
                      {consumeStats.map((line) => (
                        <div key={line}>{line}</div>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 font-mono text-xs text-[#f4b942] tabular-nums">
                    ×{selectedSlot.quantity} / {selectedDef.maxStack}
                  </div>
                </div>

                <div className="mt-4 flex flex-col gap-2">
                  {selectedDef.usable && selectedDef.usable !== 'tool' && (
                    <button
                      onClick={() => onUseItem(selectedSlot.itemId)}
                      className="rounded-lg bg-[#f4b942] px-3 py-2 text-xs font-bold text-[#091824] transition hover:bg-[#ffc95c] cursor-pointer"
                    >
                      {selectedDef.usable === 'build'
                        ? t.place
                        : selectedDef.usable === 'drink'
                          ? t.consumeDrink
                          : selectedDef.usable === 'eat'
                            ? t.consumeEat
                            : t.use}
                    </button>
                  )}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => setMovingFrom(movingFrom === selectedIdx ? null : selectedIdx)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/85 hover:bg-white/12 cursor-pointer whitespace-nowrap"
                    >
                      {movingFrom === selectedIdx ? t.cancel : t.moveSlot}
                    </button>
                    <button
                      disabled={selectedSlot.quantity < 2}
                      onClick={() => {
                        const ok = splitInventorySlot(selectedIdx);
                        if (!ok) pushToast(t.inventoryFull, 'warning');
                      }}
                      className="flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/85 hover:bg-white/12 disabled:opacity-35 cursor-pointer whitespace-nowrap"
                    >
                      <Scissors className="h-3 w-3" />
                      {t.splitStack}
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      onDropSlot(selectedIdx);
                      setSelectedIdx(null);
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-[#ef4444]/40 bg-[#ef4444]/10 px-3 py-1.5 text-xs font-semibold text-[#fca5a5] hover:bg-[#ef4444]/20 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.drop}
                  </button>
                </div>
              </>
            ) : (
              <div className="my-auto text-center text-xs text-white/50">{t.emptySlot}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
