import { computeRating, levelFromXp, rankFromRating, type RankInfo } from '@shared';
import { cn } from '@/lib/format';

export function Avatar({ emoji, color, size = 36, className }: { emoji: string; color: string; size?: number; className?: string }) {
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full ring-2 ring-white/10', className)}
      style={{ width: size, height: size, fontSize: size * 0.55, background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 55%, #000))` }}
      aria-hidden
    >
      {emoji}
    </span>
  );
}

export function RankEmblem({ rank, size = 44 }: { rank: RankInfo; size?: number }) {
  const [a, b] = rank.tier?.gradient ?? ['#4b5563', '#9ca3af'];
  const id = `rank-${rank.tier?.id ?? 'none'}-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label={rank.label} role="img">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={b} />
          <stop offset="1" stopColor={a} />
        </linearGradient>
      </defs>
      <path d="M24 3 42 11v13c0 11-7.6 18.6-18 21C13.6 42.6 6 35 6 24V11Z" fill={`url(#${id})`} stroke="rgba(255,255,255,.35)" strokeWidth="1.5" />
      {rank.ranked ? (
        <text x="24" y="29" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" style={{ fontFamily: 'var(--font-mono)' }}>
          {rank.division ?? '★'}
        </text>
      ) : (
        <text x="24" y="30" textAnchor="middle" fontSize="16" fontWeight="800" fill="#fff">
          ?
        </text>
      )}
    </svg>
  );
}

export function RankBadge({ recentWpm, compact }: { recentWpm: number[]; compact?: boolean }) {
  const rank = rankFromRating(computeRating(recentWpm), recentWpm.length);
  return (
    <div className="flex items-center gap-3">
      <RankEmblem rank={rank} size={compact ? 32 : 48} />
      <div className="min-w-0">
        <div className="text-sm font-bold" style={{ color: rank.tier?.color }}>
          {rank.label}
        </div>
        {!compact && (
          <div className="text-xs text-muted">
            {rank.ranked ? `Rating ${rank.rating}${rank.next ? ` · next: ${rank.next.label} at ${rank.next.rating}` : ' · top tier'}` : `${rank.testsUntilRanked} more test${rank.testsUntilRanked === 1 ? '' : 's'} to get ranked`}
          </div>
        )}
      </div>
    </div>
  );
}

export function LevelPill({ xp, className }: { xp: number; className?: string }) {
  const info = levelFromXp(xp);
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-xs font-bold text-accent', className)} title={`${info.title} · ${info.xpIntoLevel}/${info.xpForNext} XP`}>
      Lv {info.level}
    </span>
  );
}

export function XpBar({ xp, className }: { xp: number; className?: string }) {
  const info = levelFromXp(xp);
  return (
    <div className={className}>
      <div className="mb-1 flex justify-between text-xs">
        <span className="font-semibold text-fg">
          Level {info.level} · <span className="text-muted">{info.title}</span>
        </span>
        <span className="font-mono text-muted">
          {info.xpIntoLevel}/{info.xpForNext} XP
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-linear-to-r from-accent to-accent-2 transition-[width] duration-700" style={{ width: `${Math.round(info.progress * 100)}%` }} />
      </div>
    </div>
  );
}

export function Stars({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden>
          <path
            d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
            fill={i < count ? '#fbbf24' : 'var(--surface-2)'}
            stroke={i < count ? '#f59e0b' : 'var(--border)'}
            strokeWidth="1.2"
          />
        </svg>
      ))}
    </span>
  );
}
