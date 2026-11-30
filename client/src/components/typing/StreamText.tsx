import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { StreamEngine } from '@/lib/typing/streamEngine';
import { cn } from '@/lib/format';

interface Props {
  engine: StreamEngine;
  version: number;
  lines?: number;
  className?: string;
  dim?: boolean;
}

/** Text for stop-on-error typing (lessons, races). Keeps the active line in view. */
export function StreamText({ engine, version, lines = 3, className, dim }: Props) {
  const inner = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState(0);
  const tokens = useMemo(() => {
    const out: { start: number; text: string }[] = [];
    const re = /\S+\s*|\s+/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(engine.text))) out.push({ start: m.index, text: m[0] });
    return out;
  }, [engine.text]);

  useLayoutEffect(() => {
    const el = inner.current?.querySelector<HTMLElement>('[data-cur="1"]');
    if (!el || !inner.current) return;
    const lh = parseFloat(getComputedStyle(inner.current).lineHeight) || 40;
    const top = el.offsetTop;
    setScroll(top > lh * 0.5 ? top - lh : 0);
  }, [version, engine]);

  const pos = engine.pos;
  return (
    <div className={cn('relative overflow-hidden font-mono', dim && 'opacity-40 blur-[2px]', className)} style={{ height: `${lines * 1.6}em`, lineHeight: '1.6em' }}>
      <div ref={inner} className="relative transition-transform duration-150" style={{ transform: `translateY(${-scroll}px)`, lineHeight: '1.6em' }}>
        {tokens.map((tok) => (
          <span key={tok.start} className="inline-block whitespace-pre">
            {[...tok.text].map((ch, j) => {
              const i = tok.start + j;
              const state =
                i < pos ? (engine.errorsAt.has(i) ? 'done-error' : 'done') : i === pos ? (engine.wrongNow ? 'current-error' : 'current') : 'todo';
              return (
                <span key={j} className="stream-char" data-state={state} data-cur={i === pos ? '1' : undefined}>
                  {ch}
                </span>
              );
            })}
          </span>
        ))}
      </div>
    </div>
  );
}
