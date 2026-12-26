import { useState } from 'react';
import { CheckCircle2, LockOpen, RotateCw, Sparkles, X, Zap } from 'lucide-react';
import { PUZZLE_TITLES } from '../../game/story/storyData';
import type { PuzzleId } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';

interface PuzzlePanelProps {
  puzzleId: PuzzleId;
  onSolved: (id: PuzzleId) => void;
  onError: () => void;
  onClose: () => void;
}

const SYMBOLS = [
  { id: 'sun', uz: 'Quyosh', en: 'Sun', glyph: '☀', color: '#f4b942' },
  { id: 'wave', uz: 'To‘lqin', en: 'Wave', glyph: '≈', color: '#38bdf8' },
  { id: 'tree', uz: 'Daraxt', en: 'Tree', glyph: '▲', color: '#4ade80' },
  { id: 'peak', uz: 'Cho‘qqi', en: 'Peak', glyph: '◆', color: '#cbd5e1' },
];
const SYMBOL_ANSWER = ['sun', 'wave', 'tree', 'peak'];
const DOOR_ANSWER = ['sun', 'wave', 'tree'];
const TERMINAL_ANSWER = [4, 2, 5, 3];

export function PuzzlePanel({ puzzleId, onSolved, onError, onClose }: PuzzlePanelProps) {
  const { settings, solvedPuzzles } = useGameStore();
  const lang = settings.language;
  const alreadySolved = solvedPuzzles.includes(puzzleId);
  const [feedback, setFeedback] = useState<{ text: string; ok: boolean } | null>(null);
  const [solvedNow, setSolvedNow] = useState(alreadySolved);

  const handleSuccess = () => {
    setSolvedNow(true);
    setFeedback({
      text: lang === 'uz' ? 'Jumboq muvaffaqiyatli yechildi!' : 'Puzzle solved!',
      ok: true,
    });
    onSolved(puzzleId);
  };

  const handleFail = (msgUz: string, msgEn: string) => {
    setFeedback({ text: lang === 'uz' ? msgUz : msgEn, ok: false });
    onError();
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#f4b942]/35 bg-[#0a1a26]/98 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            {puzzleId === 'energy_puzzle' ? (
              <Zap className="h-5 w-5 text-[#facc15]" />
            ) : puzzleId === 'ancient_door_puzzle' ? (
              <LockOpen className="h-5 w-5 text-[#34d399]" />
            ) : (
              <Sparkles className="h-5 w-5 text-[#f4b942]" />
            )}
            <h2 className="font-display text-lg font-bold text-white">
              {PUZZLE_TITLES[puzzleId][lang]}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {solvedNow ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#34d399]" />
            <p className="text-sm font-bold text-[#bbf7d0]">
              {lang === 'uz' ? 'Bu mexanizm allaqachon ishga tushirilgan!' : 'Mechanism restored and active!'}
            </p>
            <button
              onClick={onClose}
              className="rounded-lg bg-[#34d399] px-5 py-2 text-xs font-bold text-[#062018] cursor-pointer"
            >
              {lang === 'uz' ? 'Davom etish' : 'Continue'}
            </button>
          </div>
        ) : (
          <>
            {puzzleId === 'symbol_puzzle' && (
              <SymbolOrderGame lang={lang} onSuccess={handleSuccess} onFail={handleFail} />
            )}
            {puzzleId === 'ancient_door_puzzle' && (
              <AncientDoorGame lang={lang} onSuccess={handleSuccess} onFail={handleFail} />
            )}
            {puzzleId === 'energy_puzzle' && (
              <EnergyRelayGame lang={lang} onSuccess={handleSuccess} />
            )}
            {puzzleId === 'terminal_puzzle' && (
              <TerminalCodeGame lang={lang} onSuccess={handleSuccess} onFail={handleFail} />
            )}

            {feedback && (
              <div
                className={`mt-4 rounded-lg border px-3 py-2 text-center text-xs font-semibold ${
                  feedback.ok
                    ? 'border-[#34d399]/50 bg-[#0d2b22] text-[#bbf7d0]'
                    : 'border-[#f87171]/50 bg-[#2d1313] text-[#fecaca]'
                }`}
              >
                {feedback.text}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function SymbolOrderGame({
  lang,
  onSuccess,
  onFail,
}: {
  lang: 'uz' | 'en';
  onSuccess: () => void;
  onFail: (uz: string, en: string) => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);

  const tap = (id: string) => {
    if (picked.includes(id)) return;
    const next = [...picked, id];
    setPicked(next);
    if (next.length === 4) {
      const ok = next.every((v, i) => v === SYMBOL_ANSWER[i]);
      if (ok) onSuccess();
      else {
        onFail(
          'Tartib noto‘g‘ri! Maslahat: Quyosh → To‘lqin → Daraxt → Cho‘qqi',
          'Wrong order! Clue: Sun → Wave → Tree → Peak'
        );
        setTimeout(() => setPicked([]), 650);
      }
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/75">
        {lang === 'uz'
          ? 'Qadimiy toshlardagi belgilarni 1 dan 4 gacha to‘g‘ri tartibda tanlang.'
          : 'Select the four ancient runes in order from 1 to 4.'}
      </p>
      <div className="grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((idx) => {
          const sym = SYMBOLS.find((s) => s.id === picked[idx]);
          return (
            <div
              key={idx}
              className="flex h-16 flex-col items-center justify-center rounded-xl border border-dashed border-white/20 bg-white/5"
            >
              {sym ? (
                <>
                  <span className="text-2xl" style={{ color: sym.color }}>{sym.glyph}</span>
                  <span className="text-[10px] text-white/70">{sym[lang]}</span>
                </>
              ) : (
                <span className="font-mono text-xs text-white/30">{idx + 1}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {SYMBOLS.map((s) => (
          <button
            key={s.id}
            disabled={picked.includes(s.id)}
            onClick={() => tap(s.id)}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-white/15 bg-[#122638] py-3 transition hover:border-[#f4b942] disabled:opacity-35 cursor-pointer"
          >
            <span className="text-2xl" style={{ color: s.color }}>{s.glyph}</span>
            <span className="text-[11px] font-semibold text-white">{s[lang]}</span>
          </button>
        ))}
      </div>
      {picked.length > 0 && (
        <button
          onClick={() => setPicked([])}
          className="text-[11px] text-white/55 hover:text-white cursor-pointer"
        >
          {lang === 'uz' ? 'Qayta boshlash' : 'Reset'}
        </button>
      )}
    </div>
  );
}

function AncientDoorGame({
  lang,
  onSuccess,
  onFail,
}: {
  lang: 'uz' | 'en';
  onSuccess: () => void;
  onFail: (uz: string, en: string) => void;
}) {
  const [rings, setRings] = useState([2, 0, 1]);

  const cycle = (i: number) => {
    setRings((prev) => prev.map((v, idx) => (idx === i ? (v + 1) % 3 : v)));
  };

  const check = () => {
    const chosen = rings.map((r) => SYMBOLS[r].id);
    if (chosen.every((v, i) => v === DOOR_ANSWER[i])) onSuccess();
    else
      onFail(
        'Eshik qulflangan. Sohil (Quyosh), Ko‘l (To‘lqin), Jungli (Daraxt) tartibini tekshiring.',
        'Locked. Align Shore (Sun), Lake (Wave), Jungle (Tree).'
      );
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/75">
        {lang === 'uz'
          ? 'G‘or eshigidagi 3 ta tosh halqani to‘g‘ri belgilarga aylantiring.'
          : 'Rotate the 3 stone door rings to match the guardian runes.'}
      </p>
      <div className="grid grid-cols-3 gap-3">
        {rings.map((val, idx) => {
          const sym = SYMBOLS[val];
          return (
            <button
              key={idx}
              onClick={() => cycle(idx)}
              className="flex flex-col items-center gap-1 rounded-xl border border-[#34d399]/35 bg-[#122638] py-4 hover:border-[#f4b942] cursor-pointer"
            >
              <span className="text-3xl" style={{ color: sym.color }}>{sym.glyph}</span>
              <span className="text-xs font-bold text-white">{sym[lang]}</span>
              <span className="text-[10px] text-white/50">{idx + 1}-halqa</span>
            </button>
          );
        })}
      </div>
      <button
        onClick={check}
        className="w-full rounded-xl bg-[#f4b942] py-2.5 text-xs font-bold text-[#091824] hover:bg-[#ffca5c] cursor-pointer"
      >
        {lang === 'uz' ? 'Eshikni ochish' : 'Unlock Door'}
      </button>
    </div>
  );
}

function EnergyRelayGame({ lang, onSuccess }: { lang: 'uz' | 'en'; onSuccess: () => void }) {
  // 3 horizontal pipes in row 1 must be horizontal (rot % 2 === 0) to link Source -> Base!
  const [rots, setRots] = useState([1, 0, 1, 1, 1, 1, 0, 1, 0]);

  const rotate = (i: number) => {
    const next = rots.map((r, idx) => (idx === i ? (r + 1) % 2 : r));
    setRots(next);
    if (next[3] === 0 && next[4] === 0 && next[5] === 0) {
      setTimeout(onSuccess, 260);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/75">
        {lang === 'uz'
          ? 'O‘rta chiziqdagi quvurlarni aylantirib, quvvatni MANBA dan BAZA ga ulang.'
          : 'Rotate the middle conduit tiles to connect POWER to BASE.'}
      </p>
      <div className="flex items-center justify-between text-[11px] font-bold">
        <span className="text-[#facc15]">⚡ {lang === 'uz' ? 'MANBA' : 'SOURCE'}</span>
        <span className="text-[#34d399]">{lang === 'uz' ? 'BAZA' : 'BASE'} ◉</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {rots.map((rot, i) => {
          const isMiddle = i >= 3 && i <= 5;
          const aligned = isMiddle && rot === 0;
          return (
            <button
              key={i}
              onClick={() => rotate(i)}
              className={`relative flex h-16 items-center justify-center rounded-xl border transition cursor-pointer ${
                aligned
                  ? 'border-[#34d399] bg-[#0e322a]'
                  : 'border-white/15 bg-[#122638] hover:border-[#f4b942]'
              }`}
            >
              <div
                className="h-2.5 w-11 rounded-full transition-transform duration-150"
                style={{
                  backgroundColor: aligned ? '#34d399' : '#64748b',
                  transform: `rotate(${rot === 0 ? 0 : 90}deg)`,
                }}
              />
              <RotateCw className="absolute right-1.5 bottom-1.5 h-3 w-3 text-white/30" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function TerminalCodeGame({
  lang,
  onSuccess,
  onFail,
}: {
  lang: 'uz' | 'en';
  onSuccess: () => void;
  onFail: (uz: string, en: string) => void;
}) {
  const [bars, setBars] = useState([1, 4, 2, 1]);

  const bump = (i: number) => {
    setBars((prev) => prev.map((v, idx) => (idx === i ? (v % 5) + 1 : v)));
  };

  const check = () => {
    if (bars.every((v, i) => v === TERMINAL_ANSWER[i])) onSuccess();
    else
      onFail(
        'Chastota mos kelmadi. Tog‘ jurnalidagi kodni eslang: 4 – 2 – 5 – 3',
        'Signal mismatch. Hint from Mountain Peak log: 4 – 2 – 5 – 3'
      );
  };

  return (
    <div className="space-y-4">
      <p className="text-xs text-white/75">
        {lang === 'uz'
          ? 'Terminal ma’lumotlarini tiklash uchun 4 ta signal chastotasini moslang (4–2–5–3).'
          : 'Align the 4 terminal carrier frequencies (4–2–5–3) to restore Island Zero.'}
      </p>
      <div className="grid grid-cols-4 gap-3">
        {bars.map((val, idx) => (
          <button
            key={idx}
            onClick={() => bump(idx)}
            className="flex flex-col items-center gap-2 rounded-xl border border-white/15 bg-[#122638] p-3 hover:border-[#34e8c9] cursor-pointer"
          >
            <div className="flex h-20 w-5 flex-col-reverse overflow-hidden rounded-md bg-white/10">
              <div
                className="w-full rounded-md bg-[#34e8c9] transition-[height] duration-150"
                style={{ height: `${val * 20}%` }}
              />
            </div>
            <span className="font-mono text-sm font-bold text-white tabular-nums">{val}</span>
          </button>
        ))}
      </div>
      <button
        onClick={check}
        className="w-full rounded-xl bg-[#34e8c9] py-2.5 text-xs font-bold text-[#062221] hover:bg-[#5ff0d8] cursor-pointer"
      >
        {lang === 'uz' ? 'Terminalni faollashtirish' : 'Restore Terminal'}
      </button>
    </div>
  );
}
