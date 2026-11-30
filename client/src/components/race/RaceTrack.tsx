import { memo } from 'react';
import { cn } from '@/lib/format';

export interface Racer {
  id: string;
  name: string;
  color: string;
  progress: number; // 0..1
  wpm: number;
  isYou?: boolean;
  isBot?: boolean;
  place?: number | null;
  nitro?: boolean;
  avatar?: string;
  connected?: boolean;
}

export function Car({ color, nitro, size = 64 }: { color: string; nitro?: boolean; size?: number }) {
  return (
    <svg width={size} height={size * 0.5} viewBox="0 0 64 32" aria-hidden className="overflow-visible">
      {nitro && (
        <g style={{ animation: 'flame 0.12s infinite', transformOrigin: '4px 16px' }}>
          <path d="M4 10 L-14 16 L4 22 Z" fill="#f97316" />
          <path d="M4 12.5 L-7 16 L4 19.5 Z" fill="#fde047" />
        </g>
      )}
      <rect x="10" y="2" width="9" height="5" rx="2" fill="#111827" />
      <rect x="10" y="25" width="9" height="5" rx="2" fill="#111827" />
      <rect x="42" y="2" width="9" height="5" rx="2" fill="#111827" />
      <rect x="42" y="25" width="9" height="5" rx="2" fill="#111827" />
      <path d="M5 9 Q5 5 10 5 L48 5 Q60 6 62 13 L62 19 Q60 26 48 27 L10 27 Q5 27 5 23 Z" fill={color} />
      <path d="M5 13 L62 13 M5 19 L62 19" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
      <path d="M33 8 L44 9 Q48 16 44 23 L33 24 Q36 16 33 8 Z" fill="#0f172a" opacity="0.85" />
      <path d="M20 9 L27 9 Q29 16 27 23 L20 23 Q18 16 20 9 Z" fill="#0f172a" opacity="0.6" />
      <rect x="58" y="8" width="3" height="4" rx="1" fill="#fef9c3" />
      <rect x="58" y="20" width="3" height="4" rx="1" fill="#fef9c3" />
    </svg>
  );
}

const PLACE = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];

export const RaceTrack = memo(function RaceTrack({ racers, moving }: { racers: Racer[]; moving?: boolean }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-[#1f2937]">
      {racers.map((r, i) => (
        <div key={r.id} className={cn('relative h-[76px] border-b-2 border-dashed border-white/10 last:border-b-0', r.isYou && 'bg-white/[0.04]')}>
          {/* lane markings */}
          <div
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 40px, rgba(255,255,255,.18) 40px 70px, transparent 70px 120px)',
              backgroundSize: '120px 2px',
              backgroundRepeat: 'repeat-x',
              backgroundPosition: '0 50%',
              animation: moving && !r.place ? `road ${Math.max(0.15, 1.2 - r.wpm / 120)}s linear infinite` : undefined,
            }}
          />
          {/* finish line */}
          <div
            className="absolute right-0 top-0 h-full w-4"
            style={{ backgroundImage: 'repeating-conic-gradient(#fff 0 25%, #111 0 50%)', backgroundSize: '8px 8px' }}
          />
          <div className="absolute left-2 top-1.5 z-10 flex items-center gap-1.5 text-[0.7rem] font-semibold text-white/80">
            <span>{r.avatar}</span>
            <span className={cn(r.isYou && 'text-white')}>{r.name}</span>
            {r.isBot && <span className="rounded bg-white/10 px-1 text-[0.6rem]">BOT</span>}
            {r.connected === false && <span className="text-[0.6rem] text-white/40">left</span>}
          </div>
          <div className="absolute bottom-1 left-2 z-10 font-mono text-[0.7rem] text-white/60">{Math.round(r.wpm)} wpm</div>
          <div
            className="absolute top-1/2 transition-[left] duration-200 ease-out"
            style={{ left: `calc((100% - 84px) * ${Math.min(1, Math.max(0, r.progress))} + 4px)`, transform: 'translateY(-50%)' }}
          >
            <Car color={r.color} nitro={r.nitro} />
          </div>
          {r.place ? (
            <div className="absolute right-[96px] top-1/2 z-10 -translate-y-1/2 rounded-lg bg-black/60 px-2 py-0.5 text-sm font-extrabold text-white">
              {r.place === 1 ? '🏆 ' : ''}
              {PLACE[r.place] ?? `${r.place}th`}
            </div>
          ) : null}
          <span className="sr-only">
            Lane {i + 1}: {r.name}, {Math.round(r.progress * 100)}% complete
          </span>
        </div>
      ))}
    </div>
  );
});
