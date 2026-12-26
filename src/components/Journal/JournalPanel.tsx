import { useState } from 'react';
import {
  BookOpen,
  Compass,
  FileText,
  Map as MapIcon,
  Sparkles,
  Sun,
  X,
  Lock,
} from 'lucide-react';
import { getRegionById } from '../../game/data';
import { DISCOVERIES, type DiscoveryDef } from '../../game/story/storyData';
import type { DiscoveryCategory } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

const TABS: { id: DiscoveryCategory; uz: string; en: string }[] = [
  { id: 'story', uz: 'Hikoya', en: 'Story' },
  { id: 'discoveries', uz: 'Kashfiyotlar', en: 'Discoveries' },
  { id: 'symbols', uz: 'Belgilar', en: 'Symbols' },
  { id: 'documents', uz: 'Hujjatlar', en: 'Documents' },
  { id: 'maps', uz: 'Xaritalar', en: 'Maps' },
  { id: 'memories', uz: 'Xotiralar', en: 'Memories' },
];

export function JournalPanel({ onClose }: { onClose: () => void }) {
  const { discoveriesFound, selectedDiscoveryId, setSelectedDiscoveryId, settings, storyStage } =
    useGameStore();
  const lang = settings.language;

  const initialTab: DiscoveryCategory = (() => {
    const sel = DISCOVERIES.find((d) => d.id === selectedDiscoveryId);
    return sel?.category || 'story';
  })();

  const [activeTab, setActiveTab] = useState<DiscoveryCategory>(initialTab);
  const foundMap = new Map(discoveriesFound.map((d) => [d.id, d.discoveredAt]));

  const filtered = DISCOVERIES.filter((d) => d.category === activeTab);
  const selectedDef: DiscoveryDef | undefined =
    DISCOVERIES.find((d) => d.id === selectedDiscoveryId && foundMap.has(d.id)) ||
    filtered.find((d) => foundMap.has(d.id));

  const formatTime = (ts?: number) => {
    if (!ts) return '';
    const d = new Date(ts);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-3 sm:p-4">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col rounded-2xl border border-[#d9b568]/30 bg-[#141a1e]/96 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#d9b568]/20 bg-[#1c1a16] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#f4b942]" />
            <div>
              <h2 className="font-display text-lg font-bold text-[#f6e8c8]">
                {lang === 'uz' ? 'Kashfiyot kundaligi' : 'Discovery Journal'}
              </h2>
              <p className="text-[11px] text-[#cbb68d] tabular-nums">
                {discoveriesFound.length} / {DISCOVERIES.length}{' '}
                {lang === 'uz' ? 'topilma' : 'discoveries'} ·{' '}
                {lang === 'uz' ? `${storyStage}-bob` : `Chapter ${storyStage}`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#cbb68d] hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={lang === 'uz' ? 'Yopish' : 'Close'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-white/10 bg-[#10161b] px-4 py-2">
          {TABS.map((tab) => {
            const countTotal = DISCOVERIES.filter((d) => d.category === tab.id).length;
            const countFound = DISCOVERIES.filter(
              (d) => d.category === tab.id && foundMap.has(d.id)
            ).length;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'border-[#f4b942]/70 bg-[#f4b942]/18 text-[#f4b942]'
                    : 'border-white/8 bg-white/5 text-white/65 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span>{tab[lang]}</span>
                <span className="font-mono text-[10px] opacity-70 tabular-nums">
                  {countFound}/{countTotal}
                </span>
              </button>
            );
          })}
        </div>

        {/* Body: Entry List + Document Viewer */}
        <div className="grid flex-1 grid-cols-1 gap-0 overflow-hidden md:grid-cols-12">
          <div className="game-scroll max-h-[34vh] overflow-y-auto border-b border-white/10 p-3 md:col-span-5 md:max-h-full md:border-r md:border-b-0 space-y-2">
            {filtered.map((item) => {
              const found = foundMap.has(item.id);
              const selected = selectedDef?.id === item.id;
              const reg = getRegionById(item.regionId);
              return (
                <button
                  key={item.id}
                  onClick={() => found && setSelectedDiscoveryId(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                    !found
                      ? 'border-white/6 bg-white/3 opacity-55 cursor-default'
                      : selected
                        ? 'border-[#f4b942]/70 bg-[#2a2216] cursor-pointer'
                        : 'border-white/10 bg-[#182026] hover:border-[#f4b942]/35 cursor-pointer'
                  }`}
                >
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/12"
                    style={{ backgroundColor: found ? `${item.color}28` : 'rgba(255,255,255,0.05)' }}
                  >
                    {!found ? (
                      <Lock className="h-4 w-4 text-white/35" />
                    ) : item.category === 'symbols' ? (
                      <Sun className="h-5 w-5" style={{ color: item.color }} />
                    ) : item.category === 'maps' ? (
                      <MapIcon className="h-5 w-5" style={{ color: item.color }} />
                    ) : item.category === 'documents' ? (
                      <FileText className="h-5 w-5" style={{ color: item.color }} />
                    ) : item.category === 'memories' ? (
                      <Sparkles className="h-5 w-5" style={{ color: item.color }} />
                    ) : (
                      <Compass className="h-5 w-5" style={{ color: item.color }} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-[#f6e8c8]">
                      {found ? item.name[lang] : lang === 'uz' ? 'Noma’lum topilma' : 'Undiscovered'}
                    </div>
                    <div className="text-[10px] text-[#cbb68d]/75">
                      {reg.name[lang]}
                      {found && foundMap.get(item.id) ? ` · ${formatTime(foundMap.get(item.id))}` : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Document Viewer */}
          <div className="game-scroll flex-1 overflow-y-auto bg-[#1b1915] p-5 md:col-span-7">
            {selectedDef ? (
              <div className="space-y-4">
                <div className="flex items-start gap-3 border-b border-[#d9b568]/20 pb-3">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#d9b568]/35"
                    style={{ backgroundColor: `${selectedDef.color}25` }}
                  >
                    <BookOpen className="h-6 w-6" style={{ color: selectedDef.color }} />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#f6e8c8]">
                      {selectedDef.name[lang]}
                    </h3>
                    <div className="text-[11px] text-[#cbb68d]">
                      {getRegionById(selectedDef.regionId).name[lang]} ·{' '}
                      {formatTime(foundMap.get(selectedDef.id))}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#d9b568]/20 bg-[#231f18] p-4 text-sm leading-relaxed text-[#f2e8d2]">
                  {selectedDef.description[lang]}
                </div>

                <div className="rounded-xl border border-[#34d399]/25 bg-[#0e2020] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#34d399]">
                    {lang === 'uz' ? 'Hikoyaga aloqasi' : 'Story connection'}
                  </div>
                  <p className="mt-1 text-xs text-[#c7f5df]">{selectedDef.storyLink[lang]}</p>
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center text-[#cbb68d]/70">
                <BookOpen className="mb-2 h-10 w-10 opacity-40" />
                <p className="max-w-xs text-xs">
                  {lang === 'uz'
                    ? 'Bu bo‘limda hali topilma yo‘q. Orolni o‘rganing va yorug‘ belgilarga yaqinlashib E tugmasini bosing.'
                    : 'No entries unlocked in this section yet. Explore the island and press E near glowing artifacts.'}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
