import { useState } from 'react';
import { CheckCircle2, Compass, Lock, ScrollText, Target, X } from 'lucide-react';
import { UI_TEXT } from '../../game/data';
import { ADVENTURE_QUESTS, DISCOVERIES } from '../../game/story/storyData';
import type { QuestCategory } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

export function QuestPanel({ onClose }: { onClose: () => void }) {
  const {
    adventureQuests,
    trackedQuestId,
    activateAdventureQuest,
    discoveriesFound,
    settings,
  } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];
  const [tab, setTab] = useState<QuestCategory>('main');

  const tabs: { id: QuestCategory; uz: string; en: string }[] = [
    { id: 'main', uz: 'Asosiy', en: 'Main' },
    { id: 'exploration', uz: 'Kashfiyot', en: 'Exploration' },
    { id: 'discovery', uz: 'Topilmalar', en: 'Discovery' },
  ];

  const completedTotal = adventureQuests.filter((q) => q.status === 'completed').length;
  const list = ADVENTURE_QUESTS.filter((q) => q.category === tab);

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-4">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <ScrollText className="h-5 w-5 text-[#f4b942]" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">{t.quests}</h2>
              <p className="text-xs text-white/55 tabular-nums">
                {completedTotal} / {ADVENTURE_QUESTS.length} ·{' '}
                {lang === 'uz' ? 'Topilmalar' : 'Discoveries'}: {discoveriesFound.length}/
                {DISCOVERIES.length}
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

        {/* Quest Category Tabs */}
        <div className="mb-3 flex gap-1.5">
          {tabs.map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                  : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
              }`}
            >
              {item.id === 'exploration' && <Compass className="h-3.5 w-3.5" />}
              {item[lang]}
            </button>
          ))}
        </div>

        <div className="game-scroll space-y-2.5 overflow-y-auto pr-1">
          {list.map((def) => {
            const state = adventureQuests.find((q) => q.id === def.id);
            const status = state?.status || 'locked';
            const prog = state?.progress ?? 0;
            const pct = Math.min(100, Math.round((prog / def.target) * 100));
            const isTracked = trackedQuestId === def.id;

            const statusLabel =
              status === 'completed'
                ? t.questCompleted
                : status === 'active'
                  ? t.questActive
                  : status === 'available'
                    ? lang === 'uz' ? 'Mavjud' : 'Available'
                    : t.questLocked;

            return (
              <div
                key={def.id}
                className={`rounded-xl border p-3.5 ${
                  status === 'active'
                    ? 'border-[#f4b942]/55 bg-[#122638]'
                    : status === 'completed'
                      ? 'border-[#34d399]/35 bg-[#0c2126]'
                      : status === 'available'
                        ? 'border-[#34b5c9]/35 bg-[#0f2230]'
                        : 'border-white/8 bg-[#0b1824]/70 opacity-60'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-white/60">
                      <span className="font-mono">0{def.order}.</span>
                      <span>{statusLabel}</span>
                      {isTracked && status !== 'completed' && (
                        <span className="rounded bg-[#f4b942]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#f4b942]">
                          {lang === 'uz' ? 'Faol kuzatuv' : 'Tracked'}
                        </span>
                      )}
                    </div>
                    <h3 className="mt-0.5 font-display text-base font-bold text-white">
                      {def.title[lang]}
                    </h3>
                  </div>

                  {status === 'completed' ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34d399]" />
                  ) : status === 'locked' ? (
                    <Lock className="h-4 w-4 shrink-0 text-white/40" />
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#f4b942] tabular-nums">
                        {Math.floor(prog)}/{def.target}
                      </span>
                      {!isTracked && (
                        <button
                          onClick={() => activateAdventureQuest(def.id)}
                          className="flex items-center gap-1 rounded-md border border-[#f4b942]/50 bg-[#f4b942]/15 px-2 py-1 text-[10px] font-bold text-[#f4b942] hover:bg-[#f4b942]/25 cursor-pointer"
                        >
                          <Target className="h-3 w-3" />
                          {lang === 'uz' ? 'Tanlash' : 'Track'}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {status !== 'locked' && (
                  <>
                    <p className="mt-1.5 text-xs text-white/70">{def.description[lang]}</p>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#f4b942]">
                      <span>{def.objective[lang]}</span>
                      <span className="text-white/55">
                        {t.reward}: {def.rewardText[lang]}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-[width] duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: status === 'completed' ? '#34d399' : '#f4b942',
                        }}
                      />
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
