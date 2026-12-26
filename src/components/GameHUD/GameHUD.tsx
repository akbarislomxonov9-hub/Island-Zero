import { useRef, useState } from 'react';
import {
  Backpack,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudRain,
  Compass,
  Droplets,
  Flame,
  Globe,
  Grid2x2,
  Hammer,
  Heart,
  Map as MapIcon,
  Minus,
  Paintbrush,
  Pause,
  Plus,
  RotateCcw,
  RotateCw,
  ScrollText,
  Ship,
  Sparkles,
  Sun,
  Trophy,
  Utensils,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { BUILDING_CATALOG } from '../../game/buildings/buildingDatabase';
import { getRegionById, ITEMS, QUICKBAR_SIZE, REGIONS, UI_TEXT } from '../../game/data';
import { getLevelForTotalXp } from '../../game/progression/progressionData';
import { getAdventureQuestById } from '../../game/story/storyData';
import { getStatBarColor } from '../../game/survival/survivalConfig';
import type { ItemId } from '../../game/types';
import { useExpansionStore } from '../../stores/expansionStore';
import { useGameStore } from '../../stores/gameStore';
import { useProgressionStore } from '../../stores/progressionStore';
import { ItemIcon } from '../ItemIcon';

interface GameHUDProps {
  onInteract: () => void;
  onJump: () => void;
  onUseItem: (itemId: ItemId) => void;
  onMobileMove: (x: number, y: number, run?: boolean) => void;
  onLookDrag: (dx: number, dy: number) => void;
  onRotateBuild: (dir?: 1 | -1) => void;
  onConfirmBuild: () => void;
  onCancelBuild: () => void;
  onOpenBuildCatalog: () => void;
  onOpenCustomize: () => void;
  onPause: () => void;
}

function formatClock(hours: number): string {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours - Math.floor(hours)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function GameHUD({
  onInteract,
  onJump,
  onUseItem,
  onMobileMove,
  onLookDrag,
  onRotateBuild,
  onConfirmBuild,
  onCancelBuild,
  onOpenBuildCatalog,
  onOpenCustomize,
  onPause,
}: GameHUDProps) {
  const {
    hud,
    settings,
    customization,
    inventory,
    quickbarSelected,
    setQuickbarSelected,
    activePanel,
    setActivePanel,
    buildModeType,
    buildValid,
    gridSnap,
    toggleGridSnap,
    buildDistance,
    setBuildDistance,
    movingBuildingId,
    setCraftingAtWorkbench,
    toasts,
    floatingFeedback,
    regionBanner,
    questBanner,
    discoveredRegions,
    adventureQuests,
    trackedQuestId,
    questHudVisible,
    toggleQuestHudVisible,
  } = useGameStore();

  const t = UI_TEXT[settings.language];
  const trackedDef = getAdventureQuestById(trackedQuestId);
  const trackedState = adventureQuests.find((q) => q.id === trackedQuestId);
  const region = getRegionById(hud.currentRegion);
  const joyRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyActive = useRef(false);
  const lookRef = useRef<{ x: number; y: number } | null>(null);

  const weatherIcon =
    hud.weather === 'rainy' ? (
      <CloudRain className="h-4 w-4 shrink-0 text-[#7dd3fc]" />
    ) : hud.weather === 'cloudy' ? (
      <Cloud className="h-4 w-4 shrink-0 text-[#cbd5e1]" />
    ) : hud.weather === 'foggy' ? (
      <CloudFog className="h-4 w-4 shrink-0 text-[#e2e8f0]" />
    ) : hud.weather === 'post_rain' ? (
      <Sparkles className="h-4 w-4 shrink-0 text-[#facc15]" />
    ) : (
      <Sun className="h-4 w-4 shrink-0 text-[#f4b942]" />
    );

  const weatherName = t[hud.weather];
  const phaseName = t[hud.timePhase];
  const windKmh = Math.round(6 + (hud.windIntensity ?? 0.35) * 28);
  const tempC = hud.temperatureC ?? 26;

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const len = Math.hypot(dx, dy);
    if (len > maxR) {
      dx = (dx / len) * maxR;
      dy = (dy / len) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onMobileMove(dx / maxR, -dy / maxR, len / maxR > 0.86);
  };

  const progState = useProgressionStore((s) => s.state);
  const progLvl = getLevelForTotalXp(progState.totalXp);
  const progPct = Math.min(100, Math.round((progLvl.xpIntoLevel / Math.max(1, progLvl.xpForNextLevel)) * 100));
  const { worldMapOpen, boatYardOpen, setWorldMapOpen, setBoatYardOpen } = useExpansionStore();

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {/* Top Left: Player name + Level/XP mini-bar + Survival stats */}
      <div className="pointer-events-auto absolute top-3 left-3 w-52 rounded-xl border border-white/12 bg-[#091824]/86 p-3 sm:top-4 sm:left-4 sm:w-60">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="truncate font-display text-sm font-bold text-white">
            {customization.name}
          </span>
          <span className="text-[11px] font-medium text-[#f4b942] whitespace-nowrap">
            {region.name[settings.language]}
          </span>
        </div>
        <button
          onClick={() => setActivePanel(activePanel === 'progression' ? 'none' : 'progression')}
          className="mb-2 flex w-full items-center gap-2 rounded-lg bg-white/5 px-2 py-1 text-left transition hover:bg-white/10 cursor-pointer"
          title={settings.language === 'uz' ? 'Rivojlanish & Do‘kon (P)' : 'Progress & Shop (P)'}
        >
          <span className="rounded bg-[#f4b942] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#091824]">
            Lv.{progLvl.level}
          </span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[#38bdf8]" style={{ width: `${progPct}%` }} />
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#f4b942]">
            {progState.coins}🪙
          </span>
        </button>

        <div className="space-y-1.5 text-[11px]">
          <StatRow
            icon={<Heart className="h-3.5 w-3.5 shrink-0 text-[#f87171]" />}
            value={hud.stats.health}
            color={getStatBarColor('health', hud.stats.health)}
            label={t.health}
          />
          <StatRow
            icon={<Utensils className="h-3.5 w-3.5 shrink-0 text-[#fb923c]" />}
            value={hud.stats.hunger}
            color={getStatBarColor('hunger', hud.stats.hunger)}
            label={t.hunger}
          />
          <StatRow
            icon={<Droplets className="h-3.5 w-3.5 shrink-0 text-[#38bdf8]" />}
            value={hud.stats.thirst}
            color={getStatBarColor('thirst', hud.stats.thirst)}
            label={t.thirst}
          />
          <StatRow
            icon={<Zap className="h-3.5 w-3.5 shrink-0 text-[#facc15]" />}
            value={hud.stats.energy}
            color={getStatBarColor('energy', hud.stats.energy)}
            label={t.energy}
          />
          <StatRow
            icon={<Flame className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />}
            value={hud.stats.stamina}
            color={getStatBarColor('stamina', hud.stats.stamina)}
            label={t.stamina}
          />
        </div>

        {/* Collapsible Current Objective indicator */}
        {trackedDef && trackedState && trackedState.status !== 'completed' && (
          <div className="mt-2.5 border-t border-white/10 pt-2">
            <button
              onClick={toggleQuestHudVisible}
              className="flex w-full items-center justify-between text-[10px] font-bold tracking-wider text-[#f4b942] uppercase cursor-pointer"
            >
              <span>{settings.language === 'uz' ? 'Joriy maqsad' : 'Current Objective'}</span>
              {questHudVisible ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            </button>
            {questHudVisible && (
              <div className="mt-1 space-y-1">
                <div className="truncate text-[11px] font-semibold text-white">
                  {trackedDef.title[settings.language]}
                </div>
                <div className="text-[10px] text-white/65 leading-tight">
                  {trackedDef.objective[settings.language]}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#f4b942] transition-[width] duration-200"
                      style={{
                        width: `${Math.min(100, Math.round((trackedState.progress / trackedDef.target) * 100))}%`,
                      }}
                    />
                  </div>
                  <span className="font-mono text-[9px] text-[#f4b942] tabular-nums">
                    {Math.floor(trackedState.progress)}/{trackedDef.target}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top Right: Living World status (time, phase, weather, temp, wind) & clickable Minimap */}
      <div className="pointer-events-auto absolute top-3 right-3 flex flex-col items-end gap-2 sm:top-4 sm:right-4">
        <div className="flex flex-col gap-1 rounded-xl border border-white/12 bg-[#091824]/86 px-3 py-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {weatherIcon}
              <span className="font-mono font-semibold tabular-nums text-white">
                {formatClock(hud.timeOfDay)}
              </span>
              <span className="text-white/35">—</span>
              <span className="font-medium text-[#f4b942] whitespace-nowrap">{phaseName}</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-white/65 whitespace-nowrap">
                {t.day} {hud.day}
              </span>
              <button
                onClick={onPause}
                className="ml-0.5 rounded-md p-1 text-white/75 transition hover:bg-white/10 hover:text-white cursor-pointer"
                aria-label={t.pause}
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-1 text-[10px] text-white/75">
            <span className="whitespace-nowrap">{weatherName}</span>
            <div className="flex items-center gap-2 font-mono tabular-nums">
              <span>{tempC}°C</span>
              <span className="flex items-center gap-0.5 text-[#7dd3fc]">
                <Wind className="h-3 w-3" />
                {windKmh}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Mini-map */}
        <button
          onClick={() => setActivePanel(activePanel === 'map' ? 'none' : 'map')}
          className="relative h-24 w-24 overflow-hidden rounded-xl border border-white/15 bg-[#0b2738]/90 transition hover:border-[#f4b942] sm:h-28 sm:w-28 cursor-pointer"
          aria-label={t.map}
        >
          <svg viewBox="-105 -105 210 210" className="h-full w-full">
            <circle cx={0} cy={0} r={88} fill="#2d6e4e" opacity={0.85} />
            <circle cx={0} cy={56} r={28} fill="#d9b568" opacity={0.85} />
            <circle cx={40} cy={4} r={17} fill="#34b5c9" />
            <circle cx={-50} cy={-18} r={22} fill="#1f4d35" />
            <circle cx={-2} cy={-48} r={20} fill="#7d8690" />
            <circle cx={48} cy={-44} r={16} fill="#b5633c" opacity={discoveredRegions.includes('lost_base') ? 1 : 0.35} />
            {REGIONS.map((r) => (
              <circle
                key={r.id}
                cx={r.center[0]}
                cy={r.center[1]}
                r={3.5}
                fill={discoveredRegions.includes(r.id) ? '#ffffff' : 'rgba(255,255,255,0.22)'}
              />
            ))}
            {/* Player arrow */}
            <g transform={`translate(${hud.playerX}, ${hud.playerZ}) rotate(${(hud.playerYaw * 180) / Math.PI})`}>
              <polygon points="0,-10 7,8 0,4 -7,8" fill="#f4b942" stroke="#081520" strokeWidth="1.5" />
            </g>
          </svg>
          <span className="absolute right-1.5 bottom-1 text-[10px] font-medium text-white/80">M</span>
        </button>
      </div>

      {/* Discovery & Quest Banners */}
      {regionBanner && (
        <div className="reveal-up absolute top-20 left-1/2 -translate-x-1/2 rounded-xl border border-[#f4b942]/45 bg-[#091824]/92 px-6 py-2.5 text-center">
          <div className="text-[11px] font-medium tracking-wider text-[#f4b942]">{t.discovered}</div>
          <div className="font-display text-lg font-bold text-white">
            {getRegionById(regionBanner).name[settings.language]}
          </div>
        </div>
      )}

      {questBanner && (
        <div className="reveal-up absolute top-24 left-1/2 -translate-x-1/2 rounded-xl border border-[#34d399]/55 bg-[#091824]/94 px-6 py-2.5 text-center">
          <div className="text-[11px] font-semibold tracking-wider text-[#34d399]">{t.questDone}</div>
        </div>
      )}

      {/* Toasts */}
      <div className="absolute top-36 right-3 flex flex-col items-end gap-1.5 sm:right-4">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              toast.tone === 'success'
                ? 'border-[#34d399]/40 bg-[#0c2924]/92 text-[#bbf7d0]'
                : toast.tone === 'warning'
                  ? 'border-[#fbbf24]/40 bg-[#2d210b]/92 text-[#fde68a]'
                  : toast.tone === 'quest'
                    ? 'border-[#f4b942]/60 bg-[#261c0a]/95 text-[#fef08a]'
                    : 'border-white/15 bg-[#0b1c29]/90 text-white'
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>

      {/* Floating Resource Collection Feedback */}
      {floatingFeedback.length > 0 && (
        <div className="pointer-events-none absolute bottom-40 left-1/2 flex -translate-x-1/2 flex-col items-center gap-1.5">
          {floatingFeedback.map((fb) => (
            <div
              key={fb.id}
              className="reveal-up flex items-center gap-1.5 rounded-lg border border-[#f4b942]/45 bg-[#091824]/92 px-3 py-1 text-xs font-bold text-[#fef08a]"
            >
              <ItemIcon itemId={fb.itemId} className="h-3.5 w-3.5" />
              <span>{fb.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Contextual Interact Prompt */}
      {hud.prompt && !buildModeType && activePanel === 'none' && (
        <div className="pointer-events-auto absolute bottom-28 left-1/2 flex -translate-x-1/2 items-center gap-2">
          <button
            onClick={onInteract}
            className="flex items-center gap-3 rounded-xl border border-[#f4b942]/60 bg-[#091824]/92 px-4 py-2.5 text-left transition hover:bg-[#122b3d] cursor-pointer"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#f4b942] font-mono text-xs font-bold text-[#091824]">
              {hud.prompt.key}
            </span>
            <div>
              <div className="text-xs font-bold text-white whitespace-nowrap">{hud.prompt.title}</div>
              {hud.prompt.subtitle && (
                <div className="text-[11px] text-[#f4b942] whitespace-nowrap">{hud.prompt.subtitle}</div>
              )}
            </div>
          </button>

          {hud.prompt.canCustomize && (
            <button
              onClick={onOpenCustomize}
              className="flex h-[54px] items-center gap-1.5 rounded-xl border border-white/20 bg-[#091824]/92 px-3 text-xs font-semibold text-white/90 hover:border-[#f4b942] hover:text-[#f4b942] cursor-pointer whitespace-nowrap"
              title={`${t.customize} (K)`}
            >
              <Paintbrush className="h-4 w-4" />
              <span className="hidden sm:inline">{t.customize} (K)</span>
            </button>
          )}
        </div>
      )}

      {/* Active Building Placement Bar */}
      {buildModeType && activePanel === 'none' && (
        <div className="pointer-events-auto absolute bottom-20 left-1/2 flex max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#091824]/95 px-3.5 py-2.5">
          <span className="rounded-md bg-white/8 px-2 py-1 text-xs font-bold text-white whitespace-nowrap">
            {BUILDING_CATALOG[buildModeType].name[settings.language]}
            {movingBuildingId ? ` · ${t.move}` : ''}
          </span>

          <span
            className={`text-xs font-bold whitespace-nowrap ${buildValid ? 'text-[#4ade80]' : 'text-[#f87171]'}`}
          >
            {buildValid ? t.place : t.invalidPlace}
          </span>

          <button
            onClick={toggleGridSnap}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
              gridSnap
                ? 'border-[#34d399]/60 bg-[#34d399]/18 text-[#86efac]'
                : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/12'
            }`}
          >
            <Grid2x2 className="h-3.5 w-3.5" />
            {gridSnap ? t.gridSnap : t.freePlace}
          </button>

          <div className="flex items-center gap-1">
            <button
              onClick={() => onRotateBuild(-1)}
              className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-white hover:bg-white/15 cursor-pointer"
              aria-label="Rotate left"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => onRotateBuild(1)}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/15 cursor-pointer whitespace-nowrap"
            >
              <RotateCw className="h-3.5 w-3.5" />
              R
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-1.5 py-1 text-[11px] text-white/80">
            <button
              onClick={() => setBuildDistance(buildDistance - 0.6)}
              className="rounded p-0.5 hover:bg-white/15 cursor-pointer"
              aria-label="Closer"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-8 text-center font-mono tabular-nums">{buildDistance.toFixed(1)}m</span>
            <button
              onClick={() => setBuildDistance(buildDistance + 0.6)}
              className="rounded p-0.5 hover:bg-white/15 cursor-pointer"
              aria-label="Farther"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          {!movingBuildingId && (
            <button
              onClick={onOpenBuildCatalog}
              className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white/85 hover:bg-white/15 cursor-pointer whitespace-nowrap"
            >
              {t.buildCatalog}
            </button>
          )}

          <button
            onClick={onConfirmBuild}
            className="rounded-lg bg-[#4ade80] px-3.5 py-1.5 text-xs font-bold text-[#082012] hover:bg-[#6ee79a] cursor-pointer whitespace-nowrap"
          >
            {t.confirm}
          </button>
          <button
            onClick={onCancelBuild}
            className="rounded-lg border border-white/15 p-1.5 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.cancel}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bottom Center: Quickbar + Functional Action Buttons */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        <div className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#091824]/88 p-1.5">
          {Array.from({ length: QUICKBAR_SIZE }).map((_, idx) => {
            const slot = inventory[idx];
            const active = quickbarSelected === idx;
            return (
              <button
                key={idx}
                onClick={() => {
                  setQuickbarSelected(idx);
                  if (slot) onUseItem(slot.itemId);
                }}
                title={slot ? ITEMS[slot.itemId].name[settings.language] : t.emptySlot}
                className={`relative flex h-11 w-11 items-center justify-center rounded-lg border transition cursor-pointer ${
                  active
                    ? 'border-[#f4b942] bg-[#f4b942]/18'
                    : 'border-white/10 bg-white/5 hover:border-white/25'
                }`}
              >
                <span className="absolute top-0.5 left-1 font-mono text-[9px] text-white/45">
                  {idx + 1}
                </span>
                {slot && (
                  <>
                    <ItemIcon itemId={slot.itemId} className="h-5 w-5" />
                    <span className="absolute right-1 bottom-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                      {slot.quantity}
                    </span>
                  </>
                )}
              </button>
            );
          })}

          <div className="mx-1 h-7 w-px bg-white/12" />

          <HudToolBtn
            active={activePanel === 'inventory'}
            onClick={() => setActivePanel(activePanel === 'inventory' ? 'none' : 'inventory')}
            label={t.inventory}
            shortcut="TAB"
            icon={<Backpack className="h-4 w-4" />}
          />
          <HudToolBtn
            active={activePanel === 'crafting'}
            onClick={() => {
              const next = activePanel === 'crafting' ? 'none' : 'crafting';
              if (next === 'crafting') setCraftingAtWorkbench(false);
              setActivePanel(next);
            }}
            label={t.crafting}
            shortcut="C"
            icon={<Hammer className="h-4 w-4" />}
          />
          <HudToolBtn
            active={activePanel === 'building' || Boolean(buildModeType)}
            onClick={() => {
              if (buildModeType) onCancelBuild();
              else onOpenBuildCatalog();
            }}
            label={t.build}
            shortcut="B"
            icon={<Compass className="h-4 w-4" />}
          />
          <HudToolBtn
            active={activePanel === 'quests'}
            onClick={() => setActivePanel(activePanel === 'quests' ? 'none' : 'quests')}
            label={t.quests}
            shortcut="Q"
            icon={<ScrollText className="h-4 w-4" />}
          />
          <HudToolBtn
            active={activePanel === 'journal'}
            onClick={() => setActivePanel(activePanel === 'journal' ? 'none' : 'journal')}
            label={settings.language === 'uz' ? 'Kundalik' : 'Journal'}
            shortcut="J"
            icon={<BookOpen className="h-4 w-4" />}
          />
          <HudToolBtn
            active={activePanel === 'map'}
            onClick={() => setActivePanel(activePanel === 'map' ? 'none' : 'map')}
            label={t.map}
            shortcut="M"
            icon={<MapIcon className="h-4 w-4" />}
          />
          <HudToolBtn
            active={activePanel === 'progression'}
            onClick={() => setActivePanel(activePanel === 'progression' ? 'none' : 'progression')}
            label={settings.language === 'uz' ? 'Yutuqlar' : 'Progress'}
            shortcut="P"
            icon={<Trophy className="h-4 w-4" />}
          />
          <div className="mx-0.5 h-7 w-px bg-white/12" />
          <HudToolBtn
            active={worldMapOpen}
            onClick={() => setWorldMapOpen(!worldMapOpen)}
            label={settings.language === 'uz' ? 'Dunyo' : 'World'}
            shortcut="O"
            icon={<Globe className="h-4 w-4 text-[#34b5c9]" />}
          />
          <HudToolBtn
            active={boatYardOpen}
            onClick={() => setBoatYardOpen(!boatYardOpen)}
            label={settings.language === 'uz' ? 'Qayiq' : 'Boats'}
            shortcut="V"
            icon={<Ship className="h-4 w-4 text-[#f4b942]" />}
          />
        </div>
      </div>

      {/* Mobile Touch Camera Look Pad (right half, only on touch screens) */}
      <div
        className="pointer-events-auto absolute right-0 bottom-20 h-44 w-40 md:hidden"
        onTouchStart={(e) => {
          const touch = e.touches[0];
          lookRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchMove={(e) => {
          if (!lookRef.current) return;
          const touch = e.touches[0];
          onLookDrag(touch.clientX - lookRef.current.x, touch.clientY - lookRef.current.y);
          lookRef.current = { x: touch.clientX, y: touch.clientY };
        }}
        onTouchEnd={() => {
          lookRef.current = null;
        }}
      />

      {/* Mobile Virtual Joystick (Bottom Left) */}
      <div
        ref={joyRef}
        onTouchStart={(e) => {
          joyActive.current = true;
          handleJoyMove(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchMove={(e) => {
          if (!joyActive.current) return;
          handleJoyMove(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchEnd={() => {
          joyActive.current = false;
          setJoyKnob({ x: 0, y: 0 });
          onMobileMove(0, 0, false);
        }}
        className="pointer-events-auto absolute bottom-20 left-4 flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-[#091824]/65 md:hidden"
      >
        <div
          className="h-10 w-10 rounded-full bg-[#f4b942]/80"
          style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
        />
      </div>

      {/* Mobile Jump & Interact Buttons (Bottom Right) */}
      <div className="pointer-events-auto absolute right-4 bottom-20 flex flex-col gap-2 md:hidden">
        <button
          onTouchStart={onInteract}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-[#f4b942]/70 bg-[#091824]/80 text-xs font-bold text-[#f4b942]"
        >
          E
        </button>
        <button
          onTouchStart={onJump}
          className="flex h-14 w-14 items-center justify-center rounded-full border border-white/25 bg-[#091824]/80 text-[11px] font-bold text-white"
        >
          ↑
        </button>
      </div>
    </div>
  );
}

function StatRow({
  icon,
  value,
  color,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  color: string;
  label: string;
}) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="flex items-center gap-2">
      {icon}
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10" title={label}>
        <div
          className="h-full rounded-full transition-[width] duration-150"
          style={{ width: `${v}%`, backgroundColor: color }}
        />
      </div>
      <span
        className={`w-7 text-right font-mono text-[10px] font-semibold tabular-nums ${
          v <= 20 ? 'text-[#fca5a5]' : 'text-white/85'
        }`}
      >
        {v}
      </span>
    </div>
  );
}

function HudToolBtn({
  icon,
  label,
  shortcut,
  active,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      title={shortcut ? `${label} (${shortcut})` : label}
      className={`flex h-11 flex-col items-center justify-center rounded-lg border px-2.5 text-[10px] font-semibold transition cursor-pointer whitespace-nowrap ${
        active
          ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
          : 'border-transparent bg-white/5 text-white/80 hover:bg-white/12 hover:text-white'
      }`}
    >
      {icon}
      <span className="mt-0.5 hidden sm:inline">{label}</span>
    </button>
  );
}
