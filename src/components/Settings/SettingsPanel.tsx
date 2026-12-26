import { Maximize2, Settings, X } from 'lucide-react';
import { UI_TEXT } from '../../game/data';
import type { DensityLevel, GraphicsQuality } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

interface SettingsPanelProps {
  onApply: () => void;
  onClose: () => void;
}

export function SettingsPanel({ onApply, onClose }: SettingsPanelProps) {
  const { settings, updateSettings } = useGameStore();
  const t = UI_TEXT[settings.language];

  const change = (partial: Parameters<typeof updateSettings>[0]) => {
    updateSettings(partial);
    onApply();
  };

  const applyPreset = (level: DensityLevel) => {
    const gfx: GraphicsQuality = level === 'low' ? 'low' : level === 'medium' ? 'medium' : 'high';
    change({
      graphicsQuality: gfx,
      weatherQuality: level,
      particleQuality: level,
      animalDensity: level,
      shadowsEnabled: level !== 'low',
    });
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  };

  const activePreset: DensityLevel | null =
    settings.graphicsQuality === 'low' && settings.weatherQuality === 'low' && settings.animalDensity === 'low'
      ? 'low'
      : settings.graphicsQuality === 'medium' && settings.weatherQuality === 'medium' && settings.animalDensity === 'medium'
        ? 'medium'
        : settings.graphicsQuality === 'high' && settings.weatherQuality === 'high' && settings.animalDensity === 'high'
          ? 'high'
          : null;

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 text-[#f4b942]" />
            <h2 className="font-display text-xl font-bold text-white">{t.settings}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="game-scroll max-h-[68vh] space-y-4 overflow-y-auto pr-1 text-xs">
          {/* Quick Performance Presets */}
          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as DensityLevel[]).map((lvl) => (
              <button
                key={lvl}
                onClick={() => applyPreset(lvl)}
                className={`rounded-lg border px-2 py-2 font-bold uppercase tracking-wide transition cursor-pointer whitespace-nowrap ${
                  activePreset === lvl
                    ? 'border-[#34d399] bg-[#34d399]/20 text-[#86efac]'
                    : 'border-white/12 bg-white/5 text-white/75 hover:bg-white/10'
                }`}
              >
                {lvl === 'low' ? t.presetLow : lvl === 'medium' ? t.presetMed : t.presetHigh}
              </button>
            ))}
          </div>

          {/* Graphics Quality */}
          <div>
            <span className="mb-1.5 block font-semibold text-white/80">{t.graphics}</span>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => change({ graphicsQuality: q })}
                  className={`rounded-lg border px-2 py-2 font-semibold transition cursor-pointer whitespace-nowrap ${
                    settings.graphicsQuality === q
                      ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                      : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                  }`}
                >
                  {t[q]}
                </button>
              ))}
            </div>
          </div>

          <SliderRow
            label={t.resScale}
            value={settings.resolutionScale}
            min={0.6}
            max={1.25}
            step={0.05}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => change({ resolutionScale: v })}
          />

          <div className="flex items-center justify-between">
            <span className="font-semibold text-white/80">{t.shadows}</span>
            <button
              onClick={() => change({ shadowsEnabled: !settings.shadowsEnabled })}
              className={`rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                settings.shadowsEnabled
                  ? 'border-[#34d399]/60 bg-[#34d399]/18 text-[#86efac]'
                  : 'border-white/12 bg-white/5 text-white/60'
              }`}
            >
              {settings.shadowsEnabled
                ? settings.language === 'uz' ? 'Yoqilgan' : 'On'
                : settings.language === 'uz' ? 'O‘chirilgan' : 'Off'}
            </button>
          </div>

          {/* Living World Quality & Time Speed */}
          <div className="border-t border-white/10 pt-3 space-y-3">
            <DensityRow
              label={t.weatherQuality}
              value={settings.weatherQuality ?? 'high'}
              labels={{ low: t.low, medium: t.medium, high: t.high }}
              onChange={(v) => change({ weatherQuality: v })}
            />
            <DensityRow
              label={t.particleQuality}
              value={settings.particleQuality ?? 'high'}
              labels={{ low: t.low, medium: t.medium, high: t.high }}
              onChange={(v) => change({ particleQuality: v })}
            />
            <DensityRow
              label={t.animalDensity}
              value={settings.animalDensity ?? 'high'}
              labels={{ low: t.low, medium: t.medium, high: t.high }}
              onChange={(v) => change({ animalDensity: v })}
            />
            <SliderRow
              label={t.dayNightSpeed}
              value={settings.dayNightSpeed ?? 1}
              min={0.25}
              max={4}
              step={0.25}
              format={(v) => `${v.toFixed(2).replace(/\.00$/, '')}×`}
              onChange={(v) => change({ dayNightSpeed: v })}
            />
          </div>

          {/* Audio */}
          <div className="border-t border-white/10 pt-3 space-y-3">
            <SliderRow
              label={t.masterVol}
              value={settings.masterVolume ?? 0.9}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => change({ masterVolume: v })}
            />
            <SliderRow
              label={t.musicVol}
              value={settings.musicVolume}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => change({ musicVolume: v })}
            />
            <SliderRow
              label={t.sfxVol}
              value={settings.sfxVolume}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => change({ sfxVolume: v })}
            />
            <SliderRow
              label={t.envVol}
              value={settings.envVolume}
              min={0}
              max={1}
              step={0.05}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => change({ envVolume: v })}
            />
          </div>

          <div className="border-t border-white/10 pt-3 space-y-3">
            <SliderRow
              label={t.camSens}
              value={settings.cameraSensitivity}
              min={0.4}
              max={2.2}
              step={0.1}
              format={(v) => `${v.toFixed(1)}×`}
              onChange={(v) => change({ cameraSensitivity: v, mouseSensitivity: v })}
            />
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3">
            <span className="font-semibold text-white/80">{t.language}</span>
            <div className="flex gap-1.5">
              <button
                onClick={() => change({ language: 'uz' })}
                className={`rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                  settings.language === 'uz'
                    ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                    : 'border-white/10 bg-white/5 text-white/70'
                }`}
              >
                O‘zbekcha
              </button>
              <button
                onClick={() => change({ language: 'en' })}
                className={`rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
                  settings.language === 'en'
                    ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                    : 'border-white/10 bg-white/5 text-white/70'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <button
            onClick={toggleFullscreen}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 font-semibold text-white hover:bg-white/12 cursor-pointer"
          >
            <Maximize2 className="h-4 w-4" />
            {t.fullscreen}
          </button>
        </div>
      </div>
    </div>
  );
}

function DensityRow({
  label,
  value,
  labels,
  onChange,
}: {
  label: string;
  value: DensityLevel;
  labels: Record<DensityLevel, string>;
  onChange: (v: DensityLevel) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="font-semibold text-white/80">{label}</span>
      <div className="flex gap-1">
        {(['low', 'medium', 'high'] as DensityLevel[]).map((lvl) => (
          <button
            key={lvl}
            onClick={() => onChange(lvl)}
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
              value === lvl
                ? 'border-[#f4b942] bg-[#f4b942]/20 text-[#f4b942]'
                : 'border-white/10 bg-white/5 text-white/65 hover:bg-white/10'
            }`}
          >
            {labels[lvl]}
          </button>
        ))}
      </div>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="font-semibold text-white/80">{label}</span>
        <span className="font-mono text-white/70 tabular-nums">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#f4b942] cursor-pointer"
      />
    </div>
  );
}
