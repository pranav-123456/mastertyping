import { memo, useLayoutEffect, useRef, useState } from 'react';
import { MousePointerClick } from 'lucide-react';
import type { WordEngine } from '@/lib/typing/wordEngine';
import { FONT_SIZES, useSettings } from '@/store/settings';
import { cn } from '@/lib/format';

interface WordProps {
  word: string;
  typed: string | undefined;
  state: 'past' | 'current' | 'future';
  idx: number;
}

const Word = memo(function Word({ word, typed, state, idx }: WordProps) {
  const t = typed ?? '';
  const len = Math.max(word.length, t.length);
  const letters = [];
  for (let j = 0; j < len; j++) {
    let cls = 'ch';
    let ch = word[j];
    if (j < t.length) {
      if (j >= word.length) {
        cls = 'ch ch-extra';
        ch = t[j];
      } else cls = t[j] === word[j] ? 'ch ch-correct' : 'ch ch-incorrect';
    }
    letters.push(
      <span key={j} className={cls}>
        {ch}
      </span>,
    );
  }
  return (
    <div className="typing-word" data-idx={idx} data-error={state === 'past' && t !== word ? 'true' : undefined}>
      {letters}
    </div>
  );
});

interface Props {
  engine: WordEngine;
  version: number;
  focused: boolean;
  onFocusRequest: () => void;
  children?: React.ReactNode; // the hidden input
}

/** Renders the words, a smooth caret, and keeps the active line in view (3 visible lines). */
export function TypingArea({ engine, version, focused, onFocusRequest, children }: Props) {
  const { caretStyle, smoothCaret, fontSize } = useSettings();
  const inner = useRef<HTMLDivElement>(null);
  const [caret, setCaret] = useState({ x: 0, y: 0 });
  const [scroll, setScroll] = useState(0);
  const [idle, setIdle] = useState(true);

  const index = engine.index;
  const visibleCount = Math.min(engine.words.length, index + 120);

  useLayoutEffect(() => {
    const root = inner.current;
    if (!root) return;
    const wordEl = root.querySelector<HTMLElement>(`[data-idx="${index}"]`);
    if (!wordEl) return;
    const base = root.getBoundingClientRect();
    const typedLen = (engine.typed[index] ?? '').length;
    const letters = wordEl.children;
    let x: number;
    let y: number;
    if (typedLen < letters.length) {
      const r = (letters[typedLen] as HTMLElement).getBoundingClientRect();
      x = r.left - base.left;
      y = r.top - base.top;
    } else if (letters.length) {
      const r = (letters[letters.length - 1] as HTMLElement).getBoundingClientRect();
      x = r.right - base.left;
      y = r.top - base.top;
    } else {
      const r = wordEl.getBoundingClientRect();
      x = r.left - base.left;
      y = r.top - base.top;
    }
    setCaret({ x, y });
    const lineH = wordEl.offsetHeight + parseFloat(getComputedStyle(root).rowGap || '0');
    const wordTop = wordEl.offsetTop;
    setScroll(wordTop > lineH * 0.5 ? wordTop - lineH : 0);
  }, [version, index, engine, fontSize]);

  useLayoutEffect(() => {
    setIdle(false);
    const id = window.setTimeout(() => setIdle(true), 900);
    return () => window.clearTimeout(id);
  }, [version]);

  return (
    <div
      className="relative cursor-text"
      style={{ fontSize: FONT_SIZES[fontSize] }}
      onClick={onFocusRequest}
      onMouseDown={(e) => {
        e.preventDefault();
        onFocusRequest();
      }}
    >
      {children}
      <div className={cn('relative overflow-hidden transition-[filter,opacity] duration-200', !focused && 'opacity-40 blur-[3px]')} style={{ height: '5em' }}>
        <div ref={inner} className="typing-words relative transition-transform duration-150 ease-out" style={{ transform: `translateY(${-scroll}px)` }}>
          {engine.words.slice(0, visibleCount).map((w, i) => (
            <Word key={i} idx={i} word={w} typed={i <= index ? engine.typed[i] : undefined} state={i < index ? 'past' : i === index ? 'current' : 'future'} />
          ))}
          {engine.status !== 'finished' && (
            <div
              className="caret"
              data-style={caretStyle}
              data-smooth={smoothCaret}
              data-idle={idle || engine.status === 'idle'}
              style={{ transform: `translate(${caret.x}px, ${caret.y}px)` }}
            />
          )}
        </div>
      </div>
      {!focused && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 text-base font-medium text-fg">
          <MousePointerClick className="h-5 w-5" /> Click here or press any key to focus
        </div>
      )}
    </div>
  );
}
