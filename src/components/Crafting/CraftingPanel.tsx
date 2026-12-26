import { useEffect, useState } from 'react';
import { Hammer, Lock, Wrench, X } from 'lucide-react';
import { CRAFTING_RECIPES, ITEMS, UI_TEXT } from '../../game/data';
import type { BuildingType } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';
import { ItemIcon } from '../ItemIcon';

interface CraftingPanelProps {
  onCraft: (recipeId: string) => void;
  onSelectBuild: (type: BuildingType) => void;
  onClose: () => void;
}

export function CraftingPanel({ onCraft, onSelectBuild, onClose }: CraftingPanelProps) {
  const { settings, countItem, craftingAtWorkbench, setCraftingAtWorkbench } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<'all' | 'buildings' | 'furniture' | 'tools' | 'materials'>('all');
  const [craftingId, setCraftingId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const tabs: { id: typeof tab; label: string }[] = [
    { id: 'all', label: t.catAll },
    { id: 'buildings', label: t.catBuildings },
    { id: 'furniture', label: t.catFurniture },
    { id: 'tools', label: t.catTools },
    { id: 'materials', label: t.catMaterials },
  ];

  useEffect(() => {
    if (!craftingId) return;
    const recipe = CRAFTING_RECIPES.find((r) => r.id === craftingId);
    const durationMs = Math.max(350, (recipe?.craftTimeSec ?? 0.6) * 1000);
    const startedAt = performance.now();
    let timer = 0;

    const tick = () => {
      const pct = Math.min(100, ((performance.now() - startedAt) / durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        onCraft(craftingId);
        setCraftingId(null);
        setProgress(0);
      } else {
        timer = window.setTimeout(tick, 32);
      }
    };
    timer = window.setTimeout(tick, 32);
    return () => window.clearTimeout(timer);
  }, [craftingId, onCraft]);

  const handleClose = () => {
    setCraftingAtWorkbench(false);
    onClose();
  };

  const filtered = CRAFTING_RECIPES.filter((r) => tab === 'all' || r.category === tab);

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            {craftingAtWorkbench ? (
              <Wrench className="h-5 w-5 text-[#34d399]" />
            ) : (
              <Hammer className="h-5 w-5 text-[#f4b942]" />
            )}
            <h2 className="font-display text-xl font-bold text-white">{t.crafting}</h2>
            {craftingAtWorkbench && (
              <span className="rounded-md border border-[#34d399]/40 bg-[#34d399]/15 px-2 py-0.5 text-[10px] font-semibold text-[#86efac]">
                {t.workbenchActive}
              </span>
            )}
          </div>
          <button
            onClick={handleClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                  : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="game-scroll grid grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
          {filtered.map((recipe) => {
            const def = ITEMS[recipe.resultItemId];
            const lockedByWorkbench = Boolean(recipe.requiresWorkbench) && !craftingAtWorkbench;
            const hasMaterials = recipe.ingredients.every((ing) => countItem(ing.itemId) >= ing.amount);
            const canCraft = !lockedByWorkbench && hasMaterials && !craftingId;
            const isCraftingThis = craftingId === recipe.id;
            const owned = countItem(recipe.resultItemId);

            return (
              <div
                key={recipe.id}
                className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                  lockedByWorkbench
                    ? 'border-white/8 bg-[#0a1924]'
                    : 'border-white/10 bg-[#0d2030]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/8">
                    <ItemIcon itemId={recipe.resultItemId} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="truncate text-sm font-bold text-white">{def.name[lang]}</h3>
                      <span className="font-mono text-[11px] text-white/55 tabular-nums">
                        ×{recipe.resultQuantity}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-white/55">{def.description[lang]}</p>
                  </div>
                </div>

                {recipe.requiresWorkbench && (
                  <div
                    className={`mt-2 flex items-center gap-1.5 text-[10px] font-semibold ${
                      craftingAtWorkbench ? 'text-[#86efac]' : 'text-[#fde68a]'
                    }`}
                  >
                    <Lock className="h-3 w-3 shrink-0" />
                    <span>{craftingAtWorkbench ? t.workbenchActive : t.workbenchRequired}</span>
                  </div>
                )}

                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                  {recipe.ingredients.map((ing) => {
                    const have = countItem(ing.itemId);
                    const ok = have >= ing.amount;
                    return (
                      <span
                        key={ing.itemId}
                        className={`font-medium tabular-nums ${ok ? 'text-[#86efac]' : 'text-[#fca5a5]'}`}
                      >
                        {ITEMS[ing.itemId].name[lang]}: {have}/{ing.amount}
                      </span>
                    );
                  })}
                </div>

                {isCraftingThis && (
                  <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#f4b942] transition-[width] duration-75"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}

                <div className="mt-3 flex items-center gap-2">
                  <button
                    disabled={Boolean(craftingId)}
                    onClick={() => {
                      if (lockedByWorkbench || !hasMaterials) {
                        onCraft(recipe.id); // Triggers audio error + Uzbek toast
                        return;
                      }
                      setProgress(0);
                      setCraftingId(recipe.id);
                    }}
                    className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      isCraftingThis
                        ? 'bg-[#f4b942]/30 text-[#fef08a]'
                        : canCraft
                          ? 'bg-[#f4b942] text-[#091824] hover:bg-[#ffc95c]'
                          : 'border border-white/12 bg-white/5 text-white/45 hover:bg-white/10'
                    }`}
                  >
                    {isCraftingThis
                      ? t.craftingInProgress
                      : lockedByWorkbench
                        ? t.workbenchRequired
                        : t.craft}
                  </button>
                  {def.buildingType && owned > 0 && (
                    <button
                      onClick={() => {
                        handleClose();
                        onSelectBuild(def.buildingType!);
                      }}
                      className="rounded-lg border border-[#34d399]/50 bg-[#34d399]/15 px-3 py-1.5 text-xs font-semibold text-[#86efac] hover:bg-[#34d399]/25 cursor-pointer whitespace-nowrap"
                    >
                      {t.place} ({owned})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
