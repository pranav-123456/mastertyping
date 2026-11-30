import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Hand, RotateCcw, Sparkles } from 'lucide-react';
import { getLesson, LESSON_SECTIONS, LESSONS, lessonStars } from '@shared';
import { Seo } from '@/components/Seo';
import { StreamText } from '@/components/typing/StreamText';
import { VirtualKeyboard } from '@/components/typing/VirtualKeyboard';
import { Stars } from '@/components/ui/badges';
import { useKeyCapture } from '@/hooks/useKeyCapture';
import { useStreamTyping } from '@/hooks/useStreamTyping';
import { FINGER_COLORS, FINGER_NAMES, fingerFor } from '@/lib/keyboard';
import { progress, type RecordedOutcome } from '@/lib/progress';
import { sfx } from '@/lib/sound';
import { generateLessonText } from '@/lib/textgen';
import type { StreamEngine } from '@/lib/typing/streamEngine';
import { FONT_SIZES, useSettings } from '@/store/settings';
import NotFoundPage from './NotFoundPage';

type Phase = 'intro' | 'typing' | 'done';

export default function LessonPage() {
  const { lessonId = '' } = useParams();
  const lesson = getLesson(lessonId);
  if (!lesson) return <NotFoundPage />;
  return <LessonRunner key={lesson.id} lessonId={lesson.id} />;
}

function LessonRunner({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId)!;
  const section = LESSON_SECTIONS.find((s) => s.id === lesson.section)!;
  const idx = LESSONS.findIndex((l) => l.id === lesson.id);
  const nextLesson = LESSONS[idx + 1];
  const navigate = useNavigate();
  const { showKeyboard, fontSize } = useSettings();
  const [seed, setSeed] = useState(() => Date.now());
  const text = useMemo(() => generateLessonText(lesson, seed), [lesson, seed]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [result, setResult] = useState<{ wpm: number; accuracy: number; stars: number; duration: number } | null>(null);
  const [outcome, setOutcome] = useState<RecordedOutcome | null>(null);

  const onFinish = useCallback(
    (e: StreamEngine) => {
      const wpm = Math.round(e.wpm() * 10) / 10;
      const accuracy = Math.round(e.accuracy() * 10) / 10;
      const stars = lessonStars(accuracy, wpm, lesson.targetWpm);
      const duration = e.elapsedMs() / 1000;
      setResult({ wpm, accuracy, stars, duration });
      setPhase('done');
      if (stars > 0) sfx.success();
      progress
        .lesson({ lessonId: lesson.id, wpm, accuracy, stars, durationSec: Math.round(duration * 10) / 10, keyStats: e.keyStats })
        .then(setOutcome)
        .catch(() => {});
    },
    [lesson],
  );

  const typing = useStreamTyping(text, { onFinish, enabled: phase === 'typing' });

  const start = useCallback(() => {
    setOutcome(null);
    setResult(null);
    setPhase('typing');
  }, []);

  const retry = useCallback(() => {
    setSeed(Date.now());
    start();
  }, [start]);

  const capture = useKeyCapture(
    {
      onChar: (c) => {
        if (phase === 'intro') {
          if (c === ' ') start();
          return;
        }
        if (phase === 'typing') typing.onChar(c);
      },
      onEnter: () => {
        if (phase === 'intro') start();
        else if (phase === 'done') nextLesson && result && result.stars > 0 ? navigate(`/learn/${nextLesson.id}`) : retry();
      },
      onTab: () => {
        if (phase !== 'intro') retry();
      },
      onEscape: () => navigate('/learn'),
    },
    { enabled: true },
  );

  const e = typing.engine;
  const nextChar = e.expected;
  const finger = fingerFor(nextChar);
  const newKeys = [...lesson.newKeys];

  return (
    <div className="relative mx-auto max-w-5xl px-4 py-8">
      <Seo title={`${lesson.title} — Typing Lesson`} description={lesson.description} path={`/learn/${lesson.id}`} />
      <textarea {...capture.inputProps} />
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link to="/learn" className="btn btn-ghost btn-sm">
          <ArrowLeft className="h-4 w-4" /> Course
        </Link>
        <div className="text-right">
          <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: section.color }}>
            {section.title} · Lesson {idx + 1}/{LESSONS.length}
          </div>
          <h1 className="text-xl font-bold">{lesson.title}</h1>
        </div>
      </div>

      {phase === 'intro' && (
        <div className="card animate-pop-in space-y-6 p-8 text-center">
          <p className="mx-auto max-w-xl text-muted">{lesson.description}</p>
          {newKeys.length > 0 && (
            <div className="flex flex-wrap justify-center gap-3">
              {newKeys.map((k) => {
                const f = fingerFor(k);
                return (
                  <div key={k} className="flex flex-col items-center gap-2">
                    <div className="kbd h-16 w-16 text-3xl font-bold" style={{ borderColor: f ? FINGER_COLORS[f] : undefined, color: f ? FINGER_COLORS[f] : undefined }}>
                      {k}
                    </div>
                    <div className="text-xs text-muted">{f ? FINGER_NAMES[f] : ''}</div>
                  </div>
                );
              })}
            </div>
          )}
          <VirtualKeyboard next={newKeys[0]} />
          <div className="flex flex-wrap items-center justify-center gap-4 text-sm text-muted">
            <span>
              🎯 Target: <b className="text-fg">{lesson.targetWpm} WPM</b> at <b className="text-fg">97%</b> for 3 stars
            </span>
            <span className="inline-flex items-center gap-1">
              <Hand className="h-4 w-4" /> Rest your fingers on <b className="text-fg">ASDF JKL;</b>
            </span>
          </div>
          <button className="btn btn-primary px-8 py-3" onClick={() => { start(); capture.focus(); }}>
            Start lesson <span className="kbd ml-1">Enter</span>
          </button>
        </div>
      )}

      {phase === 'typing' && (
        <div className="space-y-6" onClick={capture.focus}>
          <div className="flex items-center gap-6 font-mono text-sm text-muted">
            <span>
              <b className="text-lg text-accent">{Math.round(e.wpm(typing.now))}</b> wpm
            </span>
            <span>
              <b className="text-lg text-fg">{Math.round(e.accuracy())}</b>% acc
            </span>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent transition-[width] duration-150" style={{ width: `${e.progress() * 100}%` }} />
            </div>
          </div>
          <div className="card relative cursor-text p-6" style={{ fontSize: FONT_SIZES[fontSize] }}>
            <StreamText engine={e} version={typing.version} dim={!capture.focused} />
            {!capture.focused && <div className="absolute inset-0 flex items-center justify-center text-base font-semibold">Click to focus</div>}
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-muted">
            {nextChar && finger && (
              <>
                Next: <span className="kbd text-base">{nextChar === ' ' ? 'space' : nextChar}</span> with your
                <b style={{ color: FINGER_COLORS[finger] }}>{FINGER_NAMES[finger]}</b>
              </>
            )}
          </div>
          {showKeyboard && <VirtualKeyboard next={nextChar} />}
          <p className="text-center text-xs text-muted">
            Wrong keys must be corrected before you can continue · <span className="kbd">Tab</span> restart · <span className="kbd">Esc</span> back to course
          </p>
        </div>
      )}

      {phase === 'done' && result && (
        <div className="card animate-pop-in space-y-6 p-8 text-center">
          <Stars count={result.stars} size={48} />
          <h2 className="text-2xl font-bold">
            {result.stars === 3 ? 'Perfect! Lesson mastered.' : result.stars === 2 ? 'Great job!' : result.stars === 1 ? 'Lesson complete!' : 'Keep practising!'}
          </h2>
          <div className="flex justify-center gap-10">
            <div>
              <div className="font-mono text-4xl font-bold text-accent">{Math.round(result.wpm)}</div>
              <div className="text-xs uppercase text-muted">wpm (target {lesson.targetWpm})</div>
            </div>
            <div>
              <div className="font-mono text-4xl font-bold">{Math.round(result.accuracy)}%</div>
              <div className="text-xs uppercase text-muted">accuracy</div>
            </div>
            <div>
              <div className="font-mono text-4xl font-bold">{Math.round(result.duration)}s</div>
              <div className="text-xs uppercase text-muted">time</div>
            </div>
          </div>
          {result.stars < 3 && (
            <p className="text-sm text-muted">
              {result.accuracy < 85
                ? 'Aim for at least 85% accuracy to pass. Slow down and focus on hitting the right key.'
                : result.accuracy < 97
                  ? 'Reach 97% accuracy for 3 stars — precision first, speed second.'
                  : `Nearly there! Reach ${lesson.targetWpm} WPM for 3 stars.`}
            </p>
          )}
          {outcome?.counted && (
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-accent">
              <Sparkles className="h-4 w-4" /> +{outcome.xpGained} XP
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3">
            <button className="btn btn-ghost" onClick={retry}>
              <RotateCcw className="h-4 w-4" /> Try again <span className="kbd">Tab</span>
            </button>
            {nextLesson && (
              <Link to={`/learn/${nextLesson.id}`} className="btn btn-primary">
                Next: {nextLesson.title} <ArrowRight className="h-4 w-4" /> <span className="kbd">Enter</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
