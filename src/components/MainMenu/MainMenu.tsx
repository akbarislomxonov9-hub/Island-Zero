import { useEffect } from 'react';
import { BookOpen, Compass, Gamepad2, Play, Settings, Trophy, Users, X } from 'lucide-react';
import {
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  UI_TEXT,
} from '../../game/data';
import { listSaveSlots } from '../../game/save/saveSystem';
import type { BackpackStyle, HairStyle } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

interface MainMenuProps {
  onStartNew: (slotId: string) => void;
  onContinue: () => void;
  onHover: () => void;
  onClick: () => void;
  onAppearanceChange: () => void;
}

export function MainMenu({
  onStartNew,
  onContinue,
  onHover,
  onClick,
  onAppearanceChange,
}: MainMenuProps) {
  const {
    settings,
    hasAnySave,
    setSaveSlots,
    activePanel,
    setActivePanel,
    customization,
    setCustomization,
  } = useGameStore();
  const t = UI_TEXT[settings.language];

  useEffect(() => {
    listSaveSlots().then((slots) => setSaveSlots(slots));
  }, [setSaveSlots]);

  const handleOpenNew = () => {
    onClick();
    setActivePanel('character');
  };

  const handleOpenSaves = () => {
    onClick();
    setActivePanel('saves');
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-6 py-10">
      {/* Top quiet brand scrim */}
      <div className="flex w-full max-w-6xl items-center justify-end">
        <button
          onClick={() => {
            onClick();
            useGameStore.getState().updateSettings({
              language: settings.language === 'uz' ? 'en' : 'uz',
            });
          }}
          className="pointer-events-auto rounded-lg border border-white/15 bg-[#091824]/80 px-3 py-1.5 text-xs font-semibold tracking-wide text-[#eef6fb] transition hover:border-[#f4b942]/60 hover:text-[#f4b942] whitespace-nowrap shrink-0 cursor-pointer"
        >
          {settings.language === 'uz' ? 'O‘Z / EN' : 'EN / O‘Z'}
        </button>
      </div>

      {/* Center floating emblem + primary menu stack */}
      {activePanel === 'none' && (
        <div className="pointer-events-auto flex flex-col items-center gap-8 text-center">
          <div className="logo-float reveal-up">
            <div className="mb-3 flex items-center justify-center gap-2 text-[#f4b942]">
              <Compass className="h-6 w-6" />
              <span className="font-mono text-xs tracking-[0.28em] text-[#f4e4bc]">
                {t.tagline}
              </span>
            </div>
            <h1
              className="font-display text-6xl font-extrabold tracking-[0.06em] text-white sm:text-7xl md:text-8xl"
              style={{
                textShadow: '0 8px 34px rgba(4, 18, 28, 0.72), 0 2px 0 rgba(244, 185, 66, 0.5)',
              }}
            >
              ISLAND <span className="text-[#f4b942]">ZERO</span>
            </h1>
          </div>

          <div className="flex w-full max-w-xs flex-col gap-2.5 sm:max-w-[300px]">
            <button
              onMouseEnter={onHover}
              onClick={handleOpenNew}
              className="flex items-center justify-center gap-2.5 rounded-xl border border-[#f4b942]/80 bg-[#f4b942] px-6 py-3.5 text-sm font-bold tracking-wide text-[#0b1924] shadow-[0_8px_24px_rgba(244,185,66,0.3)] transition hover:scale-[1.02] hover:bg-[#ffc95c] active:scale-[0.98] whitespace-nowrap cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {t.newGame}
            </button>

            <button
              onMouseEnter={onHover}
              onClick={() => {
                onClick();
                if (hasAnySave) onContinue();
                else handleOpenSaves();
              }}
              className={`flex items-center justify-center gap-2.5 rounded-xl border px-6 py-3 text-sm font-semibold tracking-wide transition whitespace-nowrap cursor-pointer ${
                hasAnySave
                  ? 'border-white/25 bg-[#0b1c29]/88 text-white hover:border-[#34b5c9] hover:bg-[#112a3d]'
                  : 'border-white/12 bg-[#0b1c29]/60 text-white/55 hover:border-white/25 hover:text-white/80'
              }`}
            >
              {t.continueGame}
            </button>

            <button
              onMouseEnter={onHover}
              onClick={() => {
                onClick();
                setActivePanel('multiplayer');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#34b5c9]/50 bg-[#0d2838]/90 px-6 py-2.5 text-sm font-semibold tracking-wide text-[#9cebf6] transition hover:border-[#34b5c9] hover:bg-[#13384d] whitespace-nowrap cursor-pointer"
            >
              <Users className="h-4 w-4" />
              MULTIPLAYER
            </button>

            <button
              onMouseEnter={onHover}
              onClick={() => {
                onClick();
                setActivePanel('progression');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#f4b942]/45 bg-[#1b2834]/90 px-6 py-2.5 text-sm font-semibold tracking-wide text-[#f7d88b] transition hover:border-[#f4b942] hover:bg-[#243442] whitespace-nowrap cursor-pointer"
            >
              <Trophy className="h-4 w-4" />
              {settings.language === 'uz' ? 'YUTUQLAR & DO‘KON' : 'PROGRESS & SHOP'}
            </button>

            <button
              onMouseEnter={onHover}
              onClick={() => {
                onClick();
                setActivePanel('settings');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0b1c29]/82 px-6 py-2.5 text-sm font-medium text-[#e4eff5] transition hover:border-white/35 hover:bg-[#122b3e] whitespace-nowrap cursor-pointer"
            >
              <Settings className="h-4 w-4" />
              {t.settings}
            </button>

            <button
              onMouseEnter={onHover}
              onClick={() => {
                onClick();
                setActivePanel('controls');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0b1c29]/82 px-6 py-2.5 text-sm font-medium text-[#e4eff5] transition hover:border-white/35 hover:bg-[#122b3e] whitespace-nowrap cursor-pointer"
            >
              <Gamepad2 className="h-4 w-4" />
              {t.controls}
            </button>

            <button
              onMouseEnter={onHover}
              onClick={() => {
                onClick();
                setActivePanel('about');
              }}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0b1c29]/82 px-6 py-2.5 text-sm font-medium text-[#e4eff5] transition hover:border-white/35 hover:bg-[#122b3e] whitespace-nowrap cursor-pointer"
            >
              <BookOpen className="h-4 w-4" />
              {t.about}
            </button>
          </div>
        </div>
      )}

      {/* Character Customization Modal */}
      {activePanel === 'character' && (
        <div className="pointer-events-auto my-auto w-full max-w-md rounded-2xl border border-white/15 bg-[#091824]/95 p-6 shadow-2xl">
          <div className="mb-5 flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-xl font-bold text-white">{t.characterTitle}</h2>
            <button
              onClick={() => {
                onClick();
                setActivePanel('none');
              }}
              className="rounded-lg p-1.5 text-white/65 transition hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={t.close}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4 text-left text-sm">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-white/70">{t.characterName}</label>
              <input
                type="text"
                maxLength={18}
                value={customization.name}
                onChange={(e) => setCustomization({ name: e.target.value })}
                className="w-full rounded-lg border border-white/15 bg-[#0f2435] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                placeholder="Sardor"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-white/70">{t.hairStyle}</span>
              <div className="grid grid-cols-4 gap-2">
                {(['explorer', 'curly', 'ponytail', 'short'] as HairStyle[]).map((st) => (
                  <button
                    key={st}
                    onClick={() => {
                      setCustomization({ hairStyle: st });
                      onAppearanceChange();
                    }}
                    className={`rounded-lg border px-2 py-1.5 text-xs font-medium capitalize transition cursor-pointer whitespace-nowrap ${
                      customization.hairStyle === st
                        ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                        : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {st === 'explorer' ? 'Shlyapa' : st === 'curly' ? 'Jingalak' : st === 'ponytail' ? 'Uzun' : 'Qisqa'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-white/70">{t.outfitColor}</span>
              <div className="flex items-center gap-2.5">
                {OUTFIT_COLORS.map((col) => (
                  <button
                    key={col}
                    onClick={() => {
                      setCustomization({ outfitColor: col });
                      onAppearanceChange();
                    }}
                    className={`h-8 w-8 rounded-full border-2 transition cursor-pointer ${
                      customization.outfitColor === col ? 'scale-110 border-white' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: col }}
                    aria-label={col}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-white/70">{t.hairColor}</span>
                <div className="flex items-center gap-2">
                  {HAIR_COLORS.map((col) => (
                    <button
                      key={col}
                      onClick={() => {
                        setCustomization({ hairColor: col });
                        onAppearanceChange();
                      }}
                      className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                        customization.hairColor === col ? 'scale-110 border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={col}
                    />
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-medium text-white/70">{t.skinTone}</span>
                <div className="flex items-center gap-2">
                  {SKIN_TONES.map((col) => (
                    <button
                      key={col}
                      onClick={() => {
                        setCustomization({ skinTone: col });
                        onAppearanceChange();
                      }}
                      className={`h-6 w-6 rounded-full border-2 transition cursor-pointer ${
                        customization.skinTone === col ? 'scale-110 border-white' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label={col}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-white/70">{t.backpackStyle}</span>
              <div className="grid grid-cols-3 gap-2">
                {(['expedition', 'canvas', 'compact'] as BackpackStyle[]).map((bp) => (
                  <button
                    key={bp}
                    onClick={() => {
                      setCustomization({ backpackStyle: bp });
                      onAppearanceChange();
                    }}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                      customization.backpackStyle === bp
                        ? 'border-[#34b5c9] bg-[#34b5c9]/20 text-[#86e3f0]'
                        : 'border-white/10 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {bp === 'expedition' ? 'Ekspeditsiya' : bp === 'canvas' ? 'Klassik' : 'Ixcham'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5">
            <button
              onClick={() => {
                onClick();
                setActivePanel('none');
              }}
              className="rounded-lg border border-white/15 px-4 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              {t.cancel}
            </button>
            <button
              onClick={() => {
                onClick();
                const cleanName = customization.name.trim() || 'Sardor';
                setCustomization({ name: cleanName });
                onStartNew('slot_1');
              }}
              className="flex items-center gap-2 rounded-lg bg-[#f4b942] px-5 py-2 text-xs font-bold text-[#091824] transition hover:bg-[#ffc95c] cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              {t.startAdventure}
            </button>
          </div>
        </div>
      )}

      {/* Quiet bottom footer */}
      <div className="text-xs tracking-wide text-white/55">
        ISLAND ZERO · 6 hudud · Ochiq dunyo sarguzashti
      </div>
    </div>
  );
}
