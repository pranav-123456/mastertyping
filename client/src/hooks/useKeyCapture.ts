import { useCallback, useEffect, useRef, useState } from 'react';

export interface KeyHandlers {
  onChar: (c: string) => void;
  onBackspace?: (wholeWord: boolean) => void;
  onEnter?: () => void;
  onTab?: () => void;
  onEscape?: () => void;
  onCapsLock?: (on: boolean) => void;
}

const SENTINEL = ' ';

/**
 * Captures typing through a hidden textarea. Uses `beforeinput` so it works with physical keyboards,
 * mobile soft keyboards and IMEs alike. A sentinel character keeps Backspace events firing on mobile.
 */
export function useKeyCapture(handlers: KeyHandlers, { enabled = true, autoFocus = true, globalFocus = true } = {}) {
  // Callback ref so listeners re-attach if the textarea is re-mounted.
  const [el, setEl] = useState<HTMLTextAreaElement | null>(null);
  const ref = useRef<HTMLTextAreaElement | null>(null);
  ref.current = el;
  const h = useRef(handlers);
  h.current = handlers;
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const [focused, setFocused] = useState(false);

  const focus = useCallback(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    if (!el) return;
    let composing = false;
    const reset = () => {
      el.value = SENTINEL;
      try {
        el.setSelectionRange(1, 1);
      } catch {
        /* ignore */
      }
    };
    reset();

    const onKeyDown = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === 'function') h.current.onCapsLock?.(e.getModifierState('CapsLock'));
      if (!enabledRef.current) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        h.current.onTab?.();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        h.current.onEscape?.();
      } else if (e.key === 'Enter' && !composing) {
        e.preventDefault();
        h.current.onEnter?.();
      } else if (e.key === 'Backspace' && !composing) {
        e.preventDefault();
        h.current.onBackspace?.(e.ctrlKey || e.altKey || e.metaKey);
      } else if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
      }
    };

    const onBeforeInput = (e: InputEvent) => {
      if (!enabledRef.current) {
        e.preventDefault();
        return;
      }
      const t = e.inputType;
      if (t === 'insertText' || t === 'insertReplacementText') {
        if (e.data && !e.isComposing) {
          e.preventDefault();
          for (const c of e.data) h.current.onChar(c);
        }
      } else if (t === 'deleteContentBackward') {
        e.preventDefault();
        h.current.onBackspace?.(false);
      } else if (t === 'deleteWordBackward' || t === 'deleteSoftLineBackward') {
        e.preventDefault();
        h.current.onBackspace?.(true);
      } else if (t === 'insertLineBreak' || t === 'insertParagraph') {
        e.preventDefault();
        h.current.onEnter?.();
      } else if (t === 'insertFromPaste' || t === 'insertFromDrop') {
        e.preventDefault(); // no pasting into tests
      }
    };

    const flush = () => {
      const v = el.value;
      if (v === SENTINEL) return;
      if (enabledRef.current) {
        if (v.length === 0) h.current.onBackspace?.(false);
        else for (const c of v.startsWith(SENTINEL) ? v.slice(1) : v) h.current.onChar(c);
      }
      reset();
    };
    const onInput = () => {
      if (!composing) flush();
    };
    const onCompStart = () => {
      composing = true;
    };
    const onCompEnd = () => {
      composing = false;
      flush();
    };
    const onFocus = () => setFocused(true);
    const onBlur = () => setFocused(false);

    el.addEventListener('keydown', onKeyDown);
    el.addEventListener('beforeinput', onBeforeInput);
    el.addEventListener('input', onInput);
    el.addEventListener('compositionstart', onCompStart);
    el.addEventListener('compositionend', onCompEnd);
    el.addEventListener('focus', onFocus);
    el.addEventListener('blur', onBlur);
    if (autoFocus) el.focus({ preventScroll: true });
    if (document.activeElement === el) setFocused(true);
    return () => {
      el.removeEventListener('keydown', onKeyDown);
      el.removeEventListener('beforeinput', onBeforeInput);
      el.removeEventListener('input', onInput);
      el.removeEventListener('compositionstart', onCompStart);
      el.removeEventListener('compositionend', onCompEnd);
      el.removeEventListener('focus', onFocus);
      el.removeEventListener('blur', onBlur);
    };
  }, [el, autoFocus]);

  // Start typing from anywhere on the page: the first key press focuses the hidden input.
  useEffect(() => {
    if (!globalFocus) return;
    const onWindowKey = (e: KeyboardEvent) => {
      if (!enabledRef.current || e.ctrlKey || e.metaKey || e.altKey) return;
      const a = document.activeElement as HTMLElement | null;
      if (a === ref.current) return;
      const tag = a?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || a?.isContentEditable) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        h.current.onTab?.();
        focus();
        return;
      }
      if (e.key.length === 1 || e.key === 'Backspace') focus();
    };
    window.addEventListener('keydown', onWindowKey, true);
    return () => window.removeEventListener('keydown', onWindowKey, true);
  }, [globalFocus, focus]);

  const inputProps = {
    ref: setEl,
    'aria-label': 'Typing input',
    autoCapitalize: 'off',
    autoCorrect: 'off',
    autoComplete: 'off',
    spellCheck: false,
    tabIndex: 0,
    className: 'absolute left-0 top-0 h-px w-px resize-none overflow-hidden border-0 p-0 opacity-0',
    style: { caretColor: 'transparent' } as React.CSSProperties,
  } as const;

  return { ref, focus, focused, inputProps };
}
