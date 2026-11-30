import { memo } from 'react';
import type { KeyStats } from '@shared';
import { FINGER_COLORS, KEYBOARD_ROWS, keyForChar } from '@/lib/keyboard';
import { cn } from '@/lib/format';

interface Props {
  /** next character the player should type */
  next?: string;
  /** color keys by finger */
  fingers?: boolean;
  /** color keys by accuracy */
  heatmap?: KeyStats;
  className?: string;
  compact?: boolean;
}

function heatColor(stat?: { hits: number; misses: number }): string | undefined {
  if (!stat || stat.hits + stat.misses < 3) return undefined;
  const acc = stat.hits / (stat.hits + stat.misses);
  // 85% or worse = red, 100% = green
  const t = Math.max(0, Math.min(1, (acc - 0.85) / 0.15));
  const hue = Math.round(t * 130);
  return `hsl(${hue} 70% 45% / 0.55)`;
}

export const VirtualKeyboard = memo(function VirtualKeyboard({ next, fingers = true, heatmap, className, compact }: Props) {
  const target = next ? keyForChar(next) : null;
  const unit = compact ? 'clamp(1.35rem, 5.4vw, 2.2rem)' : 'clamp(1.5rem, 5.6vw, 2.75rem)';
  return (
    <div className={cn('mx-auto w-fit select-none rounded-2xl border border-line bg-surface/80 p-2 sm:p-3', className)} aria-hidden>
      <div className="flex flex-col gap-1 sm:gap-1.5">
        {KEYBOARD_ROWS.map((row, ri) => (
          <div key={ri} className="flex justify-center gap-1 sm:gap-1.5">
            {row.map((key) => {
              const isTarget = target?.id === key.id || target?.shift === key.id;
              const heat = heatmap ? heatColor(heatmap[key.id]) : undefined;
              const finger = FINGER_COLORS[key.finger];
              return (
                <div
                  key={key.id}
                  className={cn(
                    'relative flex items-center justify-center rounded-md border font-mono text-[0.6rem] font-semibold transition-all duration-100 sm:rounded-lg sm:text-xs',
                    isTarget ? 'z-10 scale-110 border-transparent text-white shadow-lg' : 'border-line text-muted',
                  )}
                  style={{
                    width: `calc(${unit} * ${key.width ?? 1})`,
                    height: unit,
                    background: isTarget
                      ? finger
                      : heat ?? (fingers ? `color-mix(in srgb, ${finger} 14%, var(--surface-2))` : 'var(--surface-2)'),
                    boxShadow: isTarget ? `0 0 18px ${finger}` : undefined,
                  }}
                  title={heatmap?.[key.id] ? `${key.label}: ${Math.round((heatmap[key.id].hits / (heatmap[key.id].hits + heatmap[key.id].misses)) * 100)}% accuracy` : undefined}
                >
                  {key.shiftLabel && !compact && <span className="absolute left-1 top-0.5 text-[0.5rem] opacity-60">{key.shiftLabel}</span>}
                  <span>{key.label}</span>
                  {key.home && <span className="absolute bottom-1 h-0.5 w-2 rounded bg-current opacity-50" />}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
});
