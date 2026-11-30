import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Volume2 } from 'lucide-react';
import { Seo } from '@/components/Seo';
import { api } from '@/lib/api';
import { playKey } from '@/lib/sound';
import type { KeySound } from '@/lib/sound';
import { useAuth } from '@/store/auth';
import { useGuest } from '@/store/guest';
import { THEMES, useSettings, type CaretStyle, type FontSize } from '@/store/settings';
import { toast } from '@/store/toasts';
import { cn } from '@/lib/format';

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="card grid gap-4 p-5 md:grid-cols-[240px_1fr]">
      <div>
        <h2 className="font-bold">{title}</h2>
        {description && <p className="text-sm text-muted">{description}</p>}
      </div>
      <div>{children}</div>
    </section>
  );
}

function Options<T extends string>({ value, options, onChange }: { value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} className={cn('btn btn-sm', value === o.id ? 'btn-primary' : 'btn-ghost')} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-1.5">
      <span className="text-sm">{label}</span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 rounded-full transition-colors', checked ? 'bg-accent' : 'bg-surface-2 ring-1 ring-line')}
      >
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-5' : 'translate-x-0.5')} />
      </button>
    </label>
  );
}

function AccountSection() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const navigate = useNavigate();
  const [pw, setPw] = useState({ current: '', next: '' });
  const [del, setDel] = useState('');
  if (!user) return null;
  return (
    <Section title="Account" description={`Signed in as ${user.email}`}>
      <div className="space-y-6">
        <form
          className="space-y-2"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await api.changePassword({ currentPassword: pw.current, newPassword: pw.next });
              toast.success('Password changed');
              setPw({ current: '', next: '' });
            } catch (err) {
              toast.error('Could not change password', (err as Error).message);
            }
          }}
        >
          <div className="text-sm font-semibold">Change password</div>
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input className="input" type="password" autoComplete="current-password" placeholder="Current password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            <input className="input" type="password" autoComplete="new-password" placeholder="New password (8+ chars)" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            <button className="btn btn-ghost" disabled={!pw.current || pw.next.length < 8}>
              Update
            </button>
          </div>
        </form>
        <form
          className="space-y-2 rounded-xl border border-bad/30 p-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!confirm('Delete your account and all progress permanently? This cannot be undone.')) return;
            try {
              await api.deleteAccount(del);
              logout();
              toast.success('Account deleted');
              navigate('/');
            } catch (err) {
              toast.error('Could not delete account', (err as Error).message);
            }
          }}
        >
          <div className="text-sm font-semibold text-bad">Delete account</div>
          <p className="text-xs text-muted">Permanently removes your profile, results, scores and achievements.</p>
          <div className="flex gap-2">
            <input className="input" type="password" placeholder="Confirm with your password" value={del} onChange={(e) => setDel(e.target.value)} />
            <button className="btn border border-bad/50 text-bad hover:bg-bad/10" disabled={!del}>
              Delete
            </button>
          </div>
        </form>
      </div>
    </Section>
  );
}

export default function SettingsPage() {
  const s = useSettings();
  const user = useAuth((st) => st.user);
  const clearGuest = useGuest((g) => g.clear);

  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-10">
      <Seo title="Settings" path="/settings" />
      <h1 className="mb-4 text-3xl font-bold">Settings</h1>

      <Section title="Theme" description="Pick the look that keeps you in the zone.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => s.set({ theme: t.id })}
              className={cn('relative overflow-hidden rounded-xl border p-3 text-left transition-all', s.theme === t.id ? 'border-accent ring-2 ring-accent/30' : 'border-line hover:border-accent/40')}
              style={{ background: t.colors[0] }}
            >
              <div className="mb-2 flex gap-1.5">
                {t.colors.slice(1).map((c) => (
                  <span key={c} className="h-4 w-4 rounded-full" style={{ background: c }} />
                ))}
              </div>
              <span className="text-sm font-semibold" style={{ color: t.colors[1] }}>
                {t.name}
              </span>
              {s.theme === t.id && <Check className="absolute right-2 top-2 h-4 w-4" style={{ color: t.colors[1] }} />}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Sound" description="Synthesised keyboard sounds — no downloads.">
        <div className="space-y-4">
          <Options<KeySound>
            value={s.keySound}
            onChange={(v) => {
              s.set({ keySound: v });
              setTimeout(() => playKey(), 30);
            }}
            options={[
              { id: 'off', label: 'Off' },
              { id: 'click', label: 'Click' },
              { id: 'typewriter', label: 'Typewriter' },
              { id: 'pop', label: 'Pop' },
              { id: 'soft', label: 'Soft' },
            ]}
          />
          <label className="flex items-center gap-3">
            <Volume2 className="h-4 w-4 text-muted" />
            <input type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => s.set({ volume: Number(e.target.value) })} className="w-56 accent-[var(--accent)]" aria-label="Volume" />
            <span className="font-mono text-xs text-muted">{Math.round(s.volume * 100)}%</span>
          </label>
          <Toggle label="Play a sound on mistakes" checked={s.errorSound} onChange={(v) => s.set({ errorSound: v })} />
        </div>
      </Section>

      <Section title="Typing" description="Make the test area feel just right.">
        <div className="space-y-4">
          <div>
            <div className="mb-2 text-sm font-semibold">Caret style</div>
            <Options<CaretStyle>
              value={s.caretStyle}
              onChange={(v) => s.set({ caretStyle: v })}
              options={[
                { id: 'line', label: '| Line' },
                { id: 'block', label: '█ Block' },
                { id: 'underline', label: '_ Underline' },
              ]}
            />
          </div>
          <div>
            <div className="mb-2 text-sm font-semibold">Font size</div>
            <Options<FontSize>
              value={s.fontSize}
              onChange={(v) => s.set({ fontSize: v })}
              options={[
                { id: 'sm', label: 'Small' },
                { id: 'md', label: 'Medium' },
                { id: 'lg', label: 'Large' },
                { id: 'xl', label: 'Huge' },
              ]}
            />
          </div>
          <Toggle label="Smooth caret animation" checked={s.smoothCaret} onChange={(v) => s.set({ smoothCaret: v })} />
          <Toggle label="Show live WPM while typing" checked={s.liveWpm} onChange={(v) => s.set({ liveWpm: v })} />
          <Toggle label="Show live accuracy while typing" checked={s.liveAccuracy} onChange={(v) => s.set({ liveAccuracy: v })} />
          <Toggle label="Show on-screen keyboard in lessons" checked={s.showKeyboard} onChange={(v) => s.set({ showKeyboard: v })} />
        </div>
      </Section>

      {!user && (
        <Section title="Guest" description="Your name in live races and your local data.">
          <div className="space-y-4">
            <input className="input max-w-xs" maxLength={16} placeholder="Guest race name" value={s.guestName} onChange={(e) => s.set({ guestName: e.target.value.replace(/[^\w-]/g, '') })} />
            <button
              className="btn btn-ghost btn-sm"
              onClick={() => {
                if (confirm('Reset all guest progress stored in this browser?')) {
                  clearGuest();
                  toast.success('Guest progress reset');
                }
              }}
            >
              Reset guest progress
            </button>
          </div>
        </Section>
      )}

      <AccountSection />

      <div className="flex justify-end">
        <button className="btn btn-ghost btn-sm" onClick={() => s.reset()}>
          Reset settings to defaults
        </button>
      </div>
    </div>
  );
}
