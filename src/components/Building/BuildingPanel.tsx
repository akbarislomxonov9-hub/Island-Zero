import { useState } from 'react';
import {
  Archive,
  Armchair,
  DoorOpen,
  Flower2,
  Grid2x2,
  Hammer,
  Home,
  Layers,
  Square,
  Triangle,
  Wrench,
  X,
} from 'lucide-react';
import {
  BUILDING_CATEGORIES,
  BUILDING_CATALOG,
  canAffordBuilding,
  getBuildingsByCategory,
  getMissingMaterials,
} from '../../game/buildings/buildingDatabase';
import { ITEMS, UI_TEXT } from '../../game/data';
import type { BuildingCategory, BuildingType } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';
import { ItemIcon } from '../ItemIcon';

interface BuildingPanelProps {
  onSelectForPlacement: (type: BuildingType) => void;
  onClose: () => void;
}

function getCategoryIcon(cat: BuildingCategory) {
  switch (cat) {
    case 'homes':
      return <Home className="h-4 w-4 shrink-0" />;
    case 'floors':
      return <Layers className="h-4 w-4 shrink-0" />;
    case 'walls':
      return <Square className="h-4 w-4 shrink-0" />;
    case 'roofs':
      return <Triangle className="h-4 w-4 shrink-0" />;
    case 'doors_windows':
      return <DoorOpen className="h-4 w-4 shrink-0" />;
    case 'furniture':
      return <Armchair className="h-4 w-4 shrink-0" />;
    case 'storage':
      return <Archive className="h-4 w-4 shrink-0" />;
    case 'decorations':
      return <Flower2 className="h-4 w-4 shrink-0" />;
    case 'utilities':
      return <Wrench className="h-4 w-4 shrink-0" />;
  }
}

/** Stylized isometric 3D-feel SVG preview card matching each structure category & silhouette */
function BuildingPreviewSVG({ type, accent }: { type: BuildingType; accent: string }) {
  const isHouse = type === 'shelter' || type === 'small_hut' || type === 'medium_house' || type === 'large_house';
  const isFloor = type === 'floor' || type === 'stone_floor' || type === 'elevated_platform';
  const isRoof = type === 'roof' || type === 'wooden_roof' || type === 'sloped_roof';
  const isWall = type === 'wall' || type === 'window' || type === 'stone_wall' || type === 'door' || type === 'double_door';
  const isStorage = type === 'storage' || type === 'large_chest';

  return (
    <svg viewBox="0 0 80 64" className="h-full w-full">
      <ellipse cx="40" cy="54" rx="26" ry="6" fill="rgba(0,0,0,0.28)" />
      {isHouse && (
        <g>
          <polygon points="18,32 40,22 62,32 62,50 40,56 18,50" fill={accent} stroke="#1a120b" strokeWidth="1.5" />
          <polygon points="18,32 40,40 40,56 18,50" fill="rgba(0,0,0,0.18)" />
          <polygon points="12,33 40,12 68,33 40,41" fill="#5e9643" stroke="#1a120b" strokeWidth="1.5" />
          <rect x="35" y="42" width="10" height="12" rx="1" fill="#4a2e1a" />
          {type !== 'shelter' && <rect x="47" y="40" width="8" height="7" rx="1" fill="#9ee6f5" />}
        </g>
      )}
      {isFloor && (
        <g>
          {type === 'elevated_platform' && (
            <>
              <rect x="20" y="34" width="4" height="18" fill="#5a3820" />
              <rect x="56" y="34" width="4" height="18" fill="#5a3820" />
              <rect x="38" y="40" width="4" height="14" fill="#4a2e1a" />
            </>
          )}
          <polygon
            points={type === 'elevated_platform' ? '14,28 40,18 66,28 40,38' : '12,42 40,30 68,42 40,54'}
            fill={accent}
            stroke="#1a120b"
            strokeWidth="1.5"
          />
          <polygon
            points={type === 'elevated_platform' ? '14,28 40,38 40,42 14,32' : '12,42 40,54 40,58 12,46'}
            fill="rgba(0,0,0,0.28)"
          />
        </g>
      )}
      {isRoof && (
        <g>
          <polygon points="12,40 40,16 68,40 40,48" fill={accent} stroke="#1a120b" strokeWidth="1.5" />
          <polygon points="12,40 40,48 40,16" fill="rgba(255,255,255,0.12)" />
        </g>
      )}
      {isWall && (
        <g>
          <rect x="18" y="16" width="44" height="36" rx="2" fill={accent} stroke="#1a120b" strokeWidth="1.5" />
          {type === 'window' && <rect x="30" y="25" width="20" height="15" rx="1" fill="#9ee6f5" stroke="#4a2e1a" strokeWidth="2" />}
          {type === 'door' && <rect x="32" y="24" width="16" height="28" rx="1" fill="#5a3820" stroke="#1a120b" strokeWidth="1.2" />}
          {type === 'double_door' && (
            <>
              <rect x="26" y="24" width="13" height="28" fill="#5a3820" stroke="#1a120b" strokeWidth="1.2" />
              <rect x="41" y="24" width="13" height="28" fill="#5a3820" stroke="#1a120b" strokeWidth="1.2" />
            </>
          )}
        </g>
      )}
      {isStorage && (
        <g>
          <rect x={type === 'large_chest' ? '14' : '22'} y="26" width={type === 'large_chest' ? '52' : '36'} height="26" rx="3" fill={accent} stroke="#1a120b" strokeWidth="1.5" />
          <rect x={type === 'large_chest' ? '14' : '22'} y="22" width={type === 'large_chest' ? '52' : '36'} height="10" rx="2" fill="#4a2e1a" />
          <rect x="37" y="31" width="6" height="8" rx="1" fill="#f4b942" />
        </g>
      )}
      {!isHouse && !isFloor && !isRoof && !isWall && !isStorage && (
        <g>
          {type === 'campfire' ? (
            <>
              <ellipse cx="40" cy="48" rx="16" ry="6" fill="#6b7280" />
              <polygon points="40,14 52,44 28,44" fill="#ff7d26" />
              <polygon points="40,24 47,44 33,44" fill="#ffe566" />
            </>
          ) : type === 'lamp' || type === 'torch' ? (
            <>
              <rect x="37" y="22" width="6" height="30" fill="#5f3f26" />
              <circle cx="40" cy="19" r="8" fill="#facc15" />
            </>
          ) : type === 'water_container' ? (
            <>
              <rect x="26" y="20" width="28" height="32" rx="6" fill={accent} stroke="#1a120b" strokeWidth="1.5" />
              <ellipse cx="40" cy="22" rx="13" ry="5" fill="#7dd3fc" />
            </>
          ) : (
            <>
              <rect x="22" y="26" width="36" height="22" rx="3" fill={accent} stroke="#1a120b" strokeWidth="1.5" />
              <rect x="26" y="20" width="28" height="8" rx="2" fill="rgba(255,255,255,0.22)" />
            </>
          )}
        </g>
      )}
    </svg>
  );
}

export function BuildingPanel({ onSelectForPlacement, onClose }: BuildingPanelProps) {
  const {
    settings,
    countItem,
    buildCategory,
    setBuildCategory,
    gridSnap,
    toggleGridSnap,
    buildings,
  } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];

  const categoryItems = getBuildingsByCategory(buildCategory);
  const [selectedType, setSelectedType] = useState<BuildingType>(
    categoryItems[0]?.type || 'small_hut'
  );

  const activeSpec =
    categoryItems.find((b) => b.type === selectedType) || categoryItems[0];

  const hasWorkbench = buildings.some((b) => b.type === 'workbench');
  const affordable = activeSpec ? canAffordBuilding(activeSpec.type, countItem) : false;
  const materials = activeSpec ? getMissingMaterials(activeSpec.type, countItem) : [];
  const craftedOwned = activeSpec ? countItem(activeSpec.itemId) : 0;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/50 p-3 sm:p-5">
      <div className="flex h-[84vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#091824]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Hammer className="h-5 w-5 text-[#f4b942]" />
            <h2 className="font-display text-xl font-bold text-white">{t.buildCatalog}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleGridSnap}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                gridSnap
                  ? 'border-[#34d399]/60 bg-[#34d399]/18 text-[#86efac]'
                  : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
              }`}
            >
              <Grid2x2 className="h-3.5 w-3.5" />
              {gridSnap ? t.gridSnap : t.freePlace}
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={t.close}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 3-column Body: Categories | Object Cards | Preview & Requirements */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[195px_1fr_275px]">
          {/* Left: 9 Building Categories */}
          <div className="game-scroll flex gap-1 overflow-x-auto border-b border-white/10 bg-[#07121b]/70 p-2.5 md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
            {BUILDING_CATEGORIES.map((cat) => {
              const active = buildCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setBuildCategory(cat.id);
                    const nextList = getBuildingsByCategory(cat.id);
                    if (nextList[0]) setSelectedType(nextList[0].type);
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#f4b942] bg-[#f4b942]/18 text-[#f4b942]'
                      : 'border-transparent bg-white/4 text-white/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span style={{ color: active ? '#f4b942' : cat.color }}>
                    {getCategoryIcon(cat.id)}
                  </span>
                  <span>{cat.name[lang]}</span>
                </button>
              );
            })}
          </div>

          {/* Center: Object Cards */}
          <div className="game-scroll grid auto-rows-max grid-cols-2 gap-3 overflow-y-auto p-4 lg:grid-cols-3">
            {categoryItems.map((spec) => {
              const canBuild = canAffordBuilding(spec.type, countItem);
              const selected = activeSpec?.type === spec.type;
              const owned = countItem(spec.itemId);
              return (
                <button
                  key={spec.type}
                  onClick={() => setSelectedType(spec.type)}
                  className={`flex flex-col rounded-xl border p-2.5 text-left transition cursor-pointer ${
                    selected
                      ? 'border-[#f4b942] bg-[#13293a]'
                      : 'border-white/10 bg-[#0d2030] hover:border-white/25'
                  }`}
                >
                  <div className="relative mb-2 flex h-20 w-full items-center justify-center rounded-lg bg-[#081520] p-1.5">
                    <BuildingPreviewSVG type={spec.type} accent={spec.accentColor} />
                    {owned > 0 && (
                      <span className="absolute top-1 right-1 rounded bg-[#34d399]/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#86efac]">
                        ×{owned}
                      </span>
                    )}
                  </div>
                  <div className="truncate text-xs font-bold text-white">{spec.name[lang]}</div>
                  <div className="mt-1 flex items-center justify-between text-[10px]">
                    <span className={canBuild ? 'text-[#86efac]' : 'text-[#fca5a5]'}>
                      {canBuild ? (lang === 'uz' ? 'Qurish mumkin' : 'Ready') : (lang === 'uz' ? 'Resurs yetarli emas' : 'Missing')}
                    </span>
                    <span className="font-mono text-white/45">
                      {spec.cost.length} {lang === 'uz' ? 'tur' : 'req'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Selected Preview, Description, Material Cost & Build Button */}
          {activeSpec && (
            <div className="flex flex-col border-t border-white/10 bg-[#07121b]/80 p-4 md:border-t-0 md:border-l">
              <div className="mb-3 flex h-32 items-center justify-center rounded-xl border border-white/10 bg-[#0b1f2e] p-2">
                <BuildingPreviewSVG type={activeSpec.type} accent={activeSpec.accentColor} />
              </div>

              <h3 className="font-display text-lg font-bold text-white">{activeSpec.name[lang]}</h3>
              <p className="mt-1 text-xs leading-relaxed text-white/65">
                {activeSpec.description[lang]}
              </p>

              {activeSpec.requiresWorkbench && !hasWorkbench && (
                <div className="mt-2.5 rounded-lg border border-[#fbbf24]/35 bg-[#2d210b]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[#fde68a]">
                  {lang === 'uz'
                    ? 'Eslatma: Murakkab obyekt (dastgoh tavsiya etiladi).'
                    : 'Note: Advanced structure (workbench recommended).'}
                </div>
              )}

              <div className="mt-4 flex-1">
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/50">
                  {t.requiredMaterials}
                </div>
                <div className="space-y-1.5">
                  {materials.map((m) => (
                    <div
                      key={m.itemId}
                      className="flex items-center justify-between rounded-lg border border-white/8 bg-[#0d2030] px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <ItemIcon itemId={m.itemId} className="h-4 w-4 shrink-0" />
                        <span className="text-white/90">{ITEMS[m.itemId].name[lang]}</span>
                      </div>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          m.missing === 0 ? 'text-[#86efac]' : 'text-[#fca5a5]'
                        }`}
                      >
                        {m.have}/{m.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-4">
                <button
                  onClick={() => {
                    if (!affordable) return;
                    onSelectForPlacement(activeSpec.type);
                  }}
                  disabled={!affordable}
                  className={`w-full rounded-xl py-2.5 text-sm font-bold transition cursor-pointer whitespace-nowrap ${
                    affordable
                      ? 'bg-[#f4b942] text-[#091824] hover:bg-[#ffc95c]'
                      : 'cursor-not-allowed bg-white/10 text-white/40'
                  }`}
                >
                  {craftedOwned > 0
                    ? `${t.place} (×${craftedOwned})`
                    : affordable
                      ? t.buildNow
                      : t.notEnough}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Controls Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#07121b]/90 px-5 py-2 text-[11px] text-white/60">
          <span>{t.buildHint}</span>
          <span>
            {lang === 'uz'
              ? 'Sichqoncha g‘ildiragi: masofa · O‘ng tugma: bekor qilish'
              : 'Mouse wheel: distance · Right click: cancel'}
          </span>
        </div>
      </div>
    </div>
  );
}

export { BUILDING_CATALOG };
