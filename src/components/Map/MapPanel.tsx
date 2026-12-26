import { useRef, useState } from 'react';
import { Map as MapIcon, Radio, Sparkles, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getRegionById, MAP_EXPLORE_GRID, REGIONS, UI_TEXT } from '../../game/data';
import {
  DISCOVERIES,
  getAdventureQuestById,
  STORY_LANDMARKS,
} from '../../game/story/storyData';
import type { RegionId } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

export function MapPanel({ onClose }: { onClose: () => void }) {
  const {
    hud,
    discoveredRegions,
    discoveriesFound,
    exploredCells,
    buildings,
    trackedQuestId,
    radioActivated,
    caveDoorOpen,
    settings,
  } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedRegion, setSelectedRegion] = useState<RegionId | null>(null);
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const trackedDef = getAdventureQuestById(trackedQuestId);
  const foundSet = new Set(discoveriesFound.map((d) => d.id));
  const cellSize = 210 / MAP_EXPLORE_GRID;
  const selRegDef = selectedRegion ? getRegionById(selectedRegion) : null;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-3 sm:p-4">
      <div className="flex w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#091824]/96 p-4 sm:p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <MapIcon className="h-5 w-5 text-[#34b5c9]" />
            <div>
              <h2 className="font-display text-xl font-bold text-white">{t.map}</h2>
              <p className="text-xs text-white/60 tabular-nums">
                {discoveredRegions.length}/{REGIONS.length} {lang === 'uz' ? 'hudud' : 'regions'} ·{' '}
                {discoveriesFound.length}/{DISCOVERIES.length}{' '}
                {lang === 'uz' ? 'topilma' : 'discoveries'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setZoom((z) => Math.max(0.85, z - 0.25))}
              className="rounded-lg border border-white/12 p-1.5 text-white/75 hover:bg-white/10 cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <button
              onClick={() => setZoom((z) => Math.min(2.6, z + 0.25))}
              className="rounded-lg border border-white/12 p-1.5 text-white/75 hover:bg-white/10 cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="rounded-lg border border-white/12 px-2 py-1 text-[10px] font-semibold text-white/70 hover:bg-white/10 cursor-pointer"
            >
              1:1
            </button>
            <button
              onClick={onClose}
              className="ml-1 rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={t.close}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div
          className="relative h-[400px] sm:h-[430px] w-full overflow-hidden rounded-xl border border-white/12 bg-[#0b3145] cursor-grab active:cursor-grabbing select-none"
          onPointerDown={(e) => {
            dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current) return;
            const dx = e.clientX - dragRef.current.x;
            const dy = e.clientY - dragRef.current.y;
            setPan({
              x: Math.max(-220, Math.min(220, dragRef.current.px + dx)),
              y: Math.max(-220, Math.min(220, dragRef.current.py + dy)),
            });
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
          }}
          onWheel={(e) => {
            setZoom((z) => Math.max(0.85, Math.min(2.6, z - e.deltaY * 0.0012)));
          }}
        >
          <svg
            viewBox="-105 -105 210 210"
            className="h-full w-full"
            style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
          >
            <circle cx={0} cy={0} r={96} fill="#135c78" opacity={0.45} />
            <circle cx={0} cy={0} r={86} fill="#448e53" />
            <circle cx={0} cy={56} r={29} fill="#e2c074" />
            <circle cx={40} cy={4} r={18} fill="#34b5c9" />
            <circle cx={-50} cy={-18} r={25} fill="#21543a" />
            <circle cx={-2} cy={-48} r={24} fill="#818b96" />
            <circle cx={48} cy={-44} r={19} fill="#b5633c" />

            {/* Fog overlay */}
            {Array.from({ length: MAP_EXPLORE_GRID * MAP_EXPLORE_GRID }).map((_, idx) => {
              if (exploredCells.includes(idx)) return null;
              const gx = idx % MAP_EXPLORE_GRID;
              const gz = Math.floor(idx / MAP_EXPLORE_GRID);
              return (
                <rect
                  key={idx}
                  x={-105 + gx * cellSize}
                  y={-105 + gz * cellSize}
                  width={cellSize + 0.25}
                  height={cellSize + 0.25}
                  fill="#071926"
                  opacity={0.48}
                />
              );
            })}

            {/* Placed buildings */}
            {buildings.map((b) => (
              <rect
                key={b.id}
                x={b.x - 1.8}
                y={b.z - 1.8}
                width={3.6}
                height={3.6}
                fill="#f59e0b"
                stroke="#091824"
                strokeWidth="0.6"
              />
            ))}

            {/* Discovery markers (found emerald vs discovered-region hinted amber) */}
            {DISCOVERIES.map((d) => {
              const found = foundSet.has(d.id);
              const regionOpen = discoveredRegions.includes(d.regionId);
              if (!found && !regionOpen) return null;
              return (
                <circle
                  key={d.id}
                  cx={d.x}
                  cy={d.z}
                  r={found ? 1.8 : 1.5}
                  fill={found ? '#34d399' : '#facc15'}
                  stroke="#091824"
                  strokeWidth="0.5"
                />
              );
            })}

            {/* Old Radio & Hidden Cave key landmarks */}
            <circle
              cx={STORY_LANDMARKS.oldRadio.x}
              cy={STORY_LANDMARKS.oldRadio.z}
              r={2.8}
              fill={radioActivated ? '#34d399' : '#fb923c'}
              stroke="#091824"
              strokeWidth="0.7"
            />
            <polygon
              points={`${STORY_LANDMARKS.hiddenCave.x},${STORY_LANDMARKS.hiddenCave.z - 3.6} ${STORY_LANDMARKS.hiddenCave.x + 3.2},${STORY_LANDMARKS.hiddenCave.z + 2.6} ${STORY_LANDMARKS.hiddenCave.x - 3.2},${STORY_LANDMARKS.hiddenCave.z + 2.6}`}
              fill={caveDoorOpen ? '#34e8c9' : '#94a3b8'}
              stroke="#091824"
              strokeWidth="0.7"
            />

            {/* Selectable region nodes */}
            {REGIONS.map((r) => {
              const found = discoveredRegions.includes(r.id);
              return (
                <g key={r.id} onClick={() => setSelectedRegion(r.id)} className="cursor-pointer">
                  <circle
                    cx={r.center[0]}
                    cy={r.center[1]}
                    r={found ? 3.5 : 2.3}
                    fill={found ? r.color : 'rgba(255,255,255,0.28)'}
                    stroke="#091824"
                    strokeWidth="0.9"
                  />
                  {found && (
                    <text
                      x={r.center[0]}
                      y={r.center[1] - 5.5}
                      textAnchor="middle"
                      fontSize="5.0"
                      fontWeight="700"
                      fill="#ffffff"
                      stroke="#091824"
                      strokeWidth="1.2"
                      paintOrder="stroke"
                    >
                      {r.name[lang]}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Tracked Quest Marker */}
            {trackedDef?.marker && (
              <g>
                <circle
                  cx={trackedDef.marker.x}
                  cy={trackedDef.marker.z}
                  r={5.5}
                  fill="none"
                  stroke="#f4b942"
                  strokeWidth="1.4"
                />
                <circle cx={trackedDef.marker.x} cy={trackedDef.marker.z} r={2.1} fill="#f4b942" />
              </g>
            )}

            {/* Player Arrow */}
            <g
              transform={`translate(${hud.playerX}, ${hud.playerZ}) rotate(${(hud.playerYaw * 180) / Math.PI})`}
            >
              <polygon
                points="0,-7.5 5.2,6 0,3 -5.2,6"
                fill="#ffffff"
                stroke="#091824"
                strokeWidth="1.2"
              />
            </g>
          </svg>

          {/* Selected Region Info Card */}
          {selRegDef && (
            <div className="absolute bottom-3 left-3 rounded-xl border border-white/15 bg-[#091824]/92 px-3.5 py-2.5 text-xs">
              <div className="font-bold text-[#f4b942]">{selRegDef.name[lang]}</div>
              <div className="text-[11px] text-white/75">{selRegDef.subtitle[lang]}</div>
            </div>
          )}
        </div>

        {/* Footer Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/65">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <Radio className="h-3.5 w-3.5 text-[#fb923c]" />
              {lang === 'uz' ? 'Radio' : 'Radio'}
            </span>
            <span className="flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5 text-[#34d399]" />
              {lang === 'uz' ? 'Topilma' : 'Found'}
            </span>
            <span className="font-mono tabular-nums text-white/50">
              X:{Math.round(hud.playerX)} Z:{Math.round(hud.playerZ)}
            </span>
          </div>
          {trackedDef && (
            <span className="text-[#f4b942] truncate max-w-xs">
              {trackedDef.title[lang]} — {trackedDef.objective[lang]}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
