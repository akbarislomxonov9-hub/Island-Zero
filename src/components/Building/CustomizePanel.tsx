import { Move, Paintbrush, Trash2, X } from 'lucide-react';
import {
  BUILDING_CATALOG,
  ROOF_COLOR_SWATCHES,
  ROOF_STYLE_OPTIONS,
  WALL_COLOR_SWATCHES,
  WALL_STYLE_OPTIONS,
} from '../../game/buildings/buildingDatabase';
import { UI_TEXT } from '../../game/data';
import type { BuildingCustomization } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

interface CustomizePanelProps {
  onCustomize: (id: string, patch: Partial<BuildingCustomization>) => void;
  onMove: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export function CustomizePanel({ onCustomize, onMove, onDelete, onClose }: CustomizePanelProps) {
  const { settings, buildings, activeCustomizeId } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];

  const b = buildings.find((it) => it.id === activeCustomizeId);
  if (!b) return null;

  const spec = BUILDING_CATALOG[b.type];
  const cust = b.customization || {};
  const hasRoof =
    spec.category === 'homes' || spec.category === 'roofs';

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Paintbrush className="h-5 w-5 text-[#f4b942]" />
            <h2 className="font-display text-lg font-bold text-white">
              {spec.name[lang]} — {t.customize}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Wall Color Swatches */}
        <div className="mb-4">
          <div className="mb-2 text-xs font-semibold text-white/75">{t.wallColor}</div>
          <div className="flex flex-wrap gap-2">
            {WALL_COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                onClick={() => onCustomize(b.id, { wallColor: sw.hex })}
                title={sw.label[lang]}
                className={`h-8 w-8 rounded-lg border-2 transition cursor-pointer ${
                  cust.wallColor === sw.hex ? 'border-[#f4b942] scale-110' : 'border-white/20'
                }`}
                style={{ backgroundColor: sw.hex }}
              />
            ))}
          </div>
        </div>

        {/* Wall Style */}
        <div className="mb-4">
          <div className="mb-2 text-xs font-semibold text-white/75">{t.wallStyle}</div>
          <div className="flex gap-2">
            {WALL_STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => onCustomize(b.id, { wallStyle: opt.id })}
                className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  (cust.wallStyle || 'wood') === opt.id
                    ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                    : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
                }`}
              >
                {opt.label[lang]}
              </button>
            ))}
          </div>
        </div>

        {/* Roof Customization for Homes & Roofs */}
        {hasRoof && (
          <>
            <div className="mb-4">
              <div className="mb-2 text-xs font-semibold text-white/75">{t.roofColor}</div>
              <div className="flex flex-wrap gap-2">
                {ROOF_COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    onClick={() => onCustomize(b.id, { roofColor: sw.hex })}
                    title={sw.label[lang]}
                    className={`h-8 w-8 rounded-lg border-2 transition cursor-pointer ${
                      cust.roofColor === sw.hex ? 'border-[#f4b942] scale-110' : 'border-white/20'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="mb-5">
              <div className="mb-2 text-xs font-semibold text-white/75">{t.roofStyle}</div>
              <div className="flex gap-2">
                {ROOF_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => onCustomize(b.id, { roofStyle: opt.id })}
                    className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                      (cust.roofStyle || 'leaf') === opt.id
                        ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                        : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    {opt.label[lang]}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* Move / Remove Actions */}
        <div className="flex gap-2 border-t border-white/10 pt-4">
          <button
            onClick={() => onMove(b.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/8 py-2.5 text-xs font-bold text-white hover:bg-white/15 cursor-pointer whitespace-nowrap"
          >
            <Move className="h-4 w-4" />
            {t.move}
          </button>
          <button
            onClick={() => onDelete(b.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#f87171]/40 bg-[#f87171]/15 py-2.5 text-xs font-bold text-[#fca5a5] hover:bg-[#f87171]/25 cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" />
            {t.remove}
          </button>
        </div>
      </div>
    </div>
  );
}
