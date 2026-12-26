import { Archive, ArrowLeft, ArrowRight, X } from 'lucide-react';
import { BUILDING_CATALOG } from '../../game/buildings/buildingDatabase';
import { ITEMS, UI_TEXT } from '../../game/data';
import { useGameStore } from '../../stores/gameStore';
import { ItemIcon } from '../ItemIcon';

interface StoragePanelProps {
  onClose: () => void;
}

export function StoragePanel({ onClose }: StoragePanelProps) {
  const {
    settings,
    inventory,
    buildings,
    activeStorageId,
    transferToStorage,
    transferFromStorage,
    pushToast,
  } = useGameStore();

  const lang = settings.language;
  const t = UI_TEXT[lang];
  const building = buildings.find((b) => b.id === activeStorageId);

  if (!building) {
    return null;
  }

  const spec = BUILDING_CATALOG[building.type];
  const capacity = spec.storageCapacity || 12;
  const storageSlots = Array.from(
    { length: capacity },
    (_, i) => building.state?.storageSlots?.[i] ?? null
  );
  const usedCount = storageSlots.filter(Boolean).length;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Archive className="h-5 w-5 text-[#f4b942]" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">{spec.name[lang]}</h2>
              <p className="text-[11px] text-white/55">
                {t.capacity}: {usedCount}/{capacity}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-2">
          {/* Player Inventory Side */}
          <div className="flex min-h-0 flex-col rounded-xl border border-white/10 bg-[#0d2030] p-3.5">
            <div className="mb-2.5 flex items-center justify-between text-xs font-bold text-white">
              <span>{t.inventory}</span>
              <span className="flex items-center gap-1 text-[10px] font-medium text-[#f4b942]">
                {lang === 'uz' ? 'Qutiga o‘tkazish' : 'Store'}
                <ArrowRight className="h-3 w-3" />
              </span>
            </div>
            <div className="game-scroll grid grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
              {inventory.map((slot, idx) => (
                <button
                  key={idx}
                  disabled={!slot}
                  onClick={() => {
                    if (!slot) return;
                    const res = transferToStorage(building.id, idx);
                    if (!res.ok && res.msg) pushToast(res.msg, 'warning');
                  }}
                  title={slot ? ITEMS[slot.itemId].name[lang] : t.emptySlot}
                  className={`relative flex h-14 flex-col items-center justify-center rounded-lg border transition ${
                    slot
                      ? 'border-white/15 bg-[#081520] hover:border-[#f4b942] cursor-pointer'
                      : 'border-white/6 bg-black/20 cursor-default'
                  }`}
                >
                  {slot && (
                    <>
                      <ItemIcon itemId={slot.itemId} className="h-6 w-6" />
                      <span className="mt-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                        {slot.quantity}
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Storage Container Side */}
          <div className="flex min-h-0 flex-col rounded-xl border border-[#f4b942]/30 bg-[#0d2030] p-3.5">
            <div className="mb-2.5 flex items-center justify-between text-xs font-bold text-white">
              <span>{t.storageTitle}</span>
              <span className="flex items-center gap-1 text-[10px] font-medium text-[#86efac]">
                <ArrowLeft className="h-3 w-3" />
                {lang === 'uz' ? 'Olish' : 'Take'}
              </span>
            </div>
            <div className="game-scroll grid grid-cols-4 gap-2 overflow-y-auto pr-1 sm:grid-cols-6">
              {storageSlots.map((slot, idx) => (
                <button
                  key={idx}
                  disabled={!slot}
                  onClick={() => {
                    if (!slot) return;
                    const res = transferFromStorage(building.id, idx);
                    if (!res.ok && res.msg) pushToast(res.msg, 'warning');
                  }}
                  title={slot ? ITEMS[slot.itemId].name[lang] : t.emptySlot}
                  className={`relative flex h-14 flex-col items-center justify-center rounded-lg border transition ${
                    slot
                      ? 'border-[#f4b942]/35 bg-[#081520] hover:border-[#34d399] cursor-pointer'
                      : 'border-white/6 bg-black/20 cursor-default'
                  }`}
                >
                  {slot && (
                    <>
                      <ItemIcon itemId={slot.itemId} className="h-6 w-6" />
                      <span className="mt-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                        {slot.quantity}
                      </span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
