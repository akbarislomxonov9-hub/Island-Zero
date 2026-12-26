import { BookOpen, Compass, Gamepad2, X } from 'lucide-react';
import { REGIONS, UI_TEXT } from '../../game/data';
import { useGameStore } from '../../stores/gameStore';

export function ControlsModal({ onClose }: { onClose: () => void }) {
  const { settings } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];

  const bindings =
    lang === 'uz'
      ? [
          ['W / A / S / D', 'Harakatlanish'],
          ['SHIFT', 'Yugurish'],
          ['SPACE', 'Sakrash / Suzishda ko‘tarilish'],
          ['E', 'Yig‘ish / Foydalanish / Uxlash'],
          ['TAB', 'Inventar'],
          ['C', 'Hunarmandchilik'],
          ['M', 'Xarita'],
          ['Q', 'Vazifalar'],
          ['R / Enter', 'Qurilishda aylantirish va o‘rnatish'],
          ['Sichqoncha', 'Kamerani aylantirish va yaqinlashtirish'],
          ['ESC', 'Tanaffus / Bekor qilish'],
        ]
      : [
          ['W / A / S / D', 'Move'],
          ['SHIFT', 'Sprint'],
          ['SPACE', 'Jump / Swim up'],
          ['E', 'Interact / Collect / Sleep'],
          ['TAB', 'Inventory'],
          ['C', 'Crafting'],
          ['M', 'Map'],
          ['Q', 'Quests'],
          ['R / Enter', 'Rotate & place building'],
          ['Mouse drag / wheel', 'Orbit camera & zoom'],
          ['ESC', 'Pause / Cancel'],
        ];

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Gamepad2 className="h-5 w-5 text-[#f4b942]" />
            <h2 className="font-display text-xl font-bold text-white">{t.controls}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2 text-xs">
          {bindings.map(([key, desc]) => (
            <div
              key={key}
              className="flex items-center justify-between border-b border-white/6 pb-2"
            >
              <span className="rounded bg-white/10 px-2 py-0.5 font-mono font-semibold text-[#f4b942]">
                {key}
              </span>
              <span className="text-white/80">{desc}</span>
            </div>
          ))}
        </div>

        <p className="mt-4 text-[11px] text-white/55">
          {lang === 'uz'
            ? 'Mobil qurilmalarda chap tomondagi joystik va o‘ng tomondagi kamera sohasi hamda E / ↑ tugmalari ishlaydi.'
            : 'On mobile devices, use the left virtual joystick, right drag pad, and E / ↑ buttons.'}
        </p>
      </div>
    </div>
  );
}

export function AboutModal({ onClose }: { onClose: () => void }) {
  const { settings } = useGameStore();
  const lang = settings.language;
  const t = UI_TEXT[lang];

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#091824]/96 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#f4b942]" />
            <h2 className="font-display text-xl font-bold text-white">{t.about}</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={t.close}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm text-white/80 leading-relaxed">
          <div className="flex items-center gap-2 text-[#f4b942]">
            <Compass className="h-4 w-4" />
            <span className="font-display font-bold tracking-wide">ISLAND ZERO</span>
          </div>
          <p className="text-xs text-white/70">
            {lang === 'uz'
              ? 'ISLAND ZERO — stilizatsiya qilingan 3D ochiq dunyo omon qolish o‘yini. Resurs yig‘ing, boshpana quring, tabiatni kuzating va Yo‘qolgan Baza sirini oching.'
              : 'ISLAND ZERO is a stylized 3D open-world survival adventure. Gather resources, craft tools, build your camp, explore six regions, and uncover the secret of the Lost Base.'}
          </p>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {REGIONS.map((r) => (
              <div key={r.id} className="rounded-lg border border-white/10 bg-white/5 px-3 py-2">
                <div className="font-mono text-[10px]" style={{ color: r.color }}>
                  {r.number}
                </div>
                <div className="font-semibold text-white">{r.name[lang]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ClueModal() {
  const { activeClueModal, setActiveClueModal, settings } = useGameStore();
  if (!activeClueModal) return null;
  const t = UI_TEXT[settings.language];

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#f4b942]/45 bg-[#091824]/96 p-6 shadow-2xl">
        <h3 className="font-display text-lg font-bold text-[#f4b942]">{activeClueModal.title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-white/85">{activeClueModal.body}</p>
        <div className="mt-5 flex justify-end">
          <button
            onClick={() => setActiveClueModal(null)}
            className="rounded-lg bg-[#f4b942] px-4 py-2 text-xs font-bold text-[#091824] hover:bg-[#ffc95c] cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
}
