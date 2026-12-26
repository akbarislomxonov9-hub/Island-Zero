import { useEffect, useState } from 'react';
import { Backpack, Home, Play, Save, Settings, Trash2, X } from 'lucide-react';
import { getRegionById, UI_TEXT } from '../../game/data';
import { deleteGame, listSaveSlots, SAVE_SLOT_IDS } from '../../game/save/saveSystem';
import { useGameStore } from '../../stores/gameStore';

interface PauseMenuProps {
  onResume: () => void;
  onSaveSlot: (slotId: string) => Promise<void>;
  onLoadSlot: (slotId: string) => Promise<void>;
  onMainMenu: () => void;
}

export function PauseMenu({ onResume, onSaveSlot, onLoadSlot, onMainMenu }: PauseMenuProps) {
  const { settings, setActivePanel, activePanel, saveSlots, setSaveSlots, mode } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (activePanel === 'saves') {
      listSaveSlots().then((s) => setSaveSlots(s));
    }
  }, [activePanel, setSaveSlots]);

  if (activePanel === 'saves') {
    return (
      <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
        <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-xl font-bold text-white">{t.saveSlots}</h2>
            <button
              onClick={() => setActivePanel('none')}
              className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={t.close}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {SAVE_SLOT_IDS.map((slotId, i) => {
              const meta = saveSlots[i];
              return (
                <div
                  key={slotId}
                  className="rounded-xl border border-white/12 bg-[#0d2030] p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs text-[#f4b942]">
                        {t.slot} {i + 1}
                      </div>
                      {meta ? (
                        <div className="mt-0.5 text-sm font-bold text-white">
                          {meta.characterName} · {t.day} {meta.day}
                        </div>
                      ) : (
                        <div className="mt-0.5 text-xs text-white/45">{t.noSave}</div>
                      )}
                      {meta && (
                        <div className="text-[11px] text-white/55">
                          {getRegionById(meta.regionId).name[lang]} · {meta.completedQuests}/8 vazifa
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {mode === 'paused' && (
                        <button
                          onClick={async () => {
                            await onSaveSlot(slotId);
                            const updated = await listSaveSlots();
                            setSaveSlots(updated);
                          }}
                          className="rounded-lg bg-[#f4b942] px-2.5 py-1.5 text-xs font-bold text-[#091824] hover:bg-[#ffc95c] cursor-pointer"
                        >
                          {t.saveGame}
                        </button>
                      )}
                      {meta && (
                        <>
                          <button
                            onClick={() => onLoadSlot(slotId)}
                            className="rounded-lg border border-[#34b5c9]/60 bg-[#34b5c9]/15 px-2.5 py-1.5 text-xs font-semibold text-[#86e3f0] hover:bg-[#34b5c9]/25 cursor-pointer"
                          >
                            {t.load}
                          </button>
                          <button
                            onClick={() => setConfirmDelete(slotId)}
                            className="rounded-lg border border-[#ef4444]/40 p-1.5 text-[#fca5a5] hover:bg-[#ef4444]/20 cursor-pointer"
                            aria-label={t.delete}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {confirmDelete === slotId && (
                    <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-xs">
                      <span className="text-[#fca5a5]">{t.deleteConfirm}</span>
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => setConfirmDelete(null)}
                          className="rounded bg-white/10 px-2 py-1 text-white cursor-pointer"
                        >
                          {t.cancel}
                        </button>
                        <button
                          onClick={async () => {
                            await deleteGame(slotId);
                            setConfirmDelete(null);
                            const updated = await listSaveSlots();
                            setSaveSlots(updated);
                          }}
                          className="rounded bg-[#ef4444] px-2 py-1 font-bold text-white cursor-pointer"
                        >
                          {t.confirm}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-xs rounded-2xl border border-white/15 bg-[#091824]/95 p-6 text-center shadow-2xl">
        <h2 className="mb-5 font-display text-2xl font-bold text-white">{t.pause}</h2>
        <div className="flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="flex items-center justify-center gap-2 rounded-xl bg-[#f4b942] px-5 py-3 text-sm font-bold text-[#091824] hover:bg-[#ffc95c] cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            {t.resume}
          </button>
          <button
            onClick={() => setActivePanel('saves')}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/12 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {t.saveGame}
          </button>
          <button
            onClick={() => {
              onResume();
              setActivePanel('inventory');
            }}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/12 cursor-pointer"
          >
            <Backpack className="h-4 w-4" />
            {t.inventory}
          </button>
          <button
            onClick={() => setActivePanel('settings')}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/12 cursor-pointer"
          >
            <Settings className="h-4 w-4" />
            {t.settings}
          </button>
          <button
            onClick={onMainMenu}
            className="mt-1 flex items-center justify-center gap-2 rounded-xl border border-[#ef4444]/35 bg-[#ef4444]/10 px-5 py-2.5 text-sm font-semibold text-[#fca5a5] hover:bg-[#ef4444]/20 cursor-pointer"
          >
            <Home className="h-4 w-4" />
            {t.mainMenu}
          </button>
        </div>
      </div>
    </div>
  );
}
