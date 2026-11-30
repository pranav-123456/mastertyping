import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useToasts } from '@/store/toasts';
import { cn } from '@/lib/format';

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const special = t.kind === 'achievement' || t.kind === 'level' || t.kind === 'rank';
        return (
          <div
            key={t.id}
            className={cn(
              'animate-pop-in pointer-events-auto flex items-start gap-3 rounded-2xl border p-3 shadow-2xl backdrop-blur',
              special ? 'border-accent/40 bg-surface/95' : 'border-line bg-surface/95',
            )}
            style={special ? { boxShadow: '0 12px 40px -12px var(--glow)' } : undefined}
          >
            <div className="mt-0.5 text-2xl leading-none">
              {t.icon ??
                (t.kind === 'success' ? (
                  <CheckCircle2 className="h-5 w-5 text-good" />
                ) : t.kind === 'error' ? (
                  <XCircle className="h-5 w-5 text-bad" />
                ) : (
                  <Info className="h-5 w-5 text-accent-2" />
                ))}
            </div>
            <div className="min-w-0 flex-1">
              {t.kind === 'achievement' && <div className="text-[0.65rem] font-bold uppercase tracking-widest text-accent">Achievement unlocked</div>}
              <div className="text-sm font-semibold text-fg">{t.title}</div>
              {t.description && <div className="text-xs text-muted">{t.description}</div>}
            </div>
            <button className="text-muted hover:text-fg" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
