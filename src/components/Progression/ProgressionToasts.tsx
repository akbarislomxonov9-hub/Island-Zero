import { Award, Coins, Sparkles, TrendingUp, X } from 'lucide-react';
import { ACHIEVEMENTS, RARITY_COLORS, RARITY_LABELS } from '../../game/progression/progressionData';
import { useGameStore } from '../../stores/gameStore';
import { useProgressionStore } from '../../stores/progressionStore';

export function ProgressionToasts() {
  const { settings } = useGameStore();
  const lang = settings.language;
  const { xpPopups, achievementQueue, levelUpBanner, dismissAchievement, setLevelUpBanner } =
    useProgressionStore();

  const activeAchItem = achievementQueue[0];
  const activeAch = activeAchItem
    ? ACHIEVEMENTS.find((a) => a.id === activeAchItem.achievementId)
    : undefined;

  return (
    <div className="pointer-events-none fixed inset-0 z-50">
      {/* Level Up Banner (top-center, auto-dismisses) */}
      {levelUpBanner && (
        <div className="pointer-events-auto absolute left-1/2 top-16 -translate-x-1/2 reveal-up">
          <div className="flex items-center gap-3 rounded-2xl border border-[#f4b942]/80 bg-[#091824]/95 px-5 py-3 shadow-2xl">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#f4b942] text-[#091824]">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#f4b942]">
                {lang === 'uz' ? 'YANGI DARAJA!' : 'LEVEL UP!'}
              </div>
              <div className="font-display text-lg font-extrabold text-white leading-tight">
                Level {levelUpBanner.level}
                {levelUpBanner.coins > 0 && (
                  <span className="ml-2 text-xs font-semibold text-[#f4b942]">
                    +{levelUpBanner.coins} Coins
                  </span>
                )}
              </div>
            </div>
            <button
              onClick={() => setLevelUpBanner(null)}
              className="ml-2 rounded-lg p-1 text-white/55 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Achievement Unlock Card (top-right, non-intrusive) */}
      {activeAch && (
        <div className="pointer-events-auto absolute right-4 top-20 w-72 max-w-[90vw] reveal-up">
          <div
            className="rounded-2xl border-2 bg-[#091824]/96 p-3.5 text-white shadow-2xl"
            style={{ borderColor: RARITY_COLORS[activeAch.rarity] }}
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#091824]"
                style={{ backgroundColor: RARITY_COLORS[activeAch.rarity] }}
              >
                <Award className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className="text-[10px] font-bold uppercase tracking-wider"
                    style={{ color: RARITY_COLORS[activeAch.rarity] }}
                  >
                    {lang === 'uz' ? 'YUTUQ OCHILDI' : 'ACHIEVEMENT'} · {RARITY_LABELS[activeAch.rarity][lang]}
                  </span>
                  <button
                    onClick={dismissAchievement}
                    className="text-white/50 hover:text-white cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-0.5 truncate font-display text-sm font-bold text-white">
                  {activeAch.name[lang]}
                </div>
                <p className="mt-0.5 text-[11px] text-white/75 line-clamp-2">
                  {activeAch.description[lang]}
                </p>
                <div className="mt-2 flex items-center gap-3 text-[11px] font-semibold">
                  <span className="flex items-center gap-1 text-[#38bdf8]">
                    <Sparkles className="h-3 w-3" /> +{activeAch.xpReward} XP
                  </span>
                  <span className="flex items-center gap-1 text-[#f4b942]">
                    <Coins className="h-3 w-3" /> +{activeAch.coinReward}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Compact XP Gain Popups (right-middle) */}
      {xpPopups.length > 0 && (
        <div className="absolute right-4 bottom-32 flex flex-col items-end gap-1.5">
          {xpPopups.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#091824]/90 px-3 py-1.5 text-xs font-semibold text-white shadow-lg reveal-up"
            >
              <span className="text-white/80">{p.label}</span>
              {p.xp > 0 && <span className="text-[#38bdf8]">+{p.xp} XP</span>}
              {p.coins > 0 && <span className="text-[#f4b942]">+{p.coins}🪙</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
