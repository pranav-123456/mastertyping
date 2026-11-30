import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { Logo } from '@/components/layout/Layout';
import { Seo } from '@/components/Seo';
import { api } from '@/lib/api';
import { syncGuestProgress } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { useGuest } from '@/store/guest';
import { toast } from '@/store/toasts';

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const navigate = useNavigate();
  const loc = useLocation();
  const setSession = useAuth((s) => s.setSession);
  const guestXp = useGuest((s) => s.stats.xp);
  const [form, setForm] = useState({ email: '', username: '', identifier: '', password: '' });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isRegister = mode === 'register';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = isRegister
        ? await api.register({ email: form.email, username: form.username, password: form.password })
        : await api.login({ identifier: form.identifier, password: form.password });
      setSession(res.token, res.user);
      await syncGuestProgress();
      toast.success(isRegister ? `Welcome to MasterTyping, ${res.user.username}!` : `Welcome back, ${res.user.username}!`);
      const from = (loc.state as { from?: string } | null)?.from;
      navigate(from ?? '/profile', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4 py-12">
      <Seo title={isRegister ? 'Create your account' : 'Sign in'} path={isRegister ? '/register' : '/login'} />
      <div className="mb-8 flex justify-center">
        <Logo />
      </div>
      <div className="card animate-pop-in p-7">
        <h1 className="text-2xl font-bold">{isRegister ? 'Create your free account' : 'Welcome back'}</h1>
        <p className="mb-6 mt-1 text-sm text-muted">
          {isRegister ? 'Save progress, join the leaderboards and sync across devices.' : 'Sign in to continue your streak.'}
        </p>
        {guestXp > 0 && (
          <div className="mb-4 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2 text-xs text-accent">
            ✨ Your guest progress ({guestXp} XP) will be moved to your account.
          </div>
        )}
        <form className="space-y-4" onSubmit={submit}>
          {isRegister ? (
            <>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">Email</span>
                <input className="input" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </label>
              <label className="block space-y-1">
                <span className="text-sm font-semibold">Username</span>
                <input
                  className="input"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={20}
                  pattern="[a-zA-Z0-9_]+"
                  title="Letters, numbers and underscores only"
                  value={form.username}
                  onChange={(e) => setForm({ ...form, username: e.target.value })}
                />
                <span className="text-xs text-muted">3–20 characters: letters, numbers, underscores. Shown on leaderboards.</span>
              </label>
            </>
          ) : (
            <label className="block space-y-1">
              <span className="text-sm font-semibold">Email or username</span>
              <input className="input" autoComplete="username" required value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} />
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-sm font-semibold">Password</span>
            <div className="relative">
              <input
                className="input pr-10"
                type={show ? 'text' : 'password'}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                required
                minLength={isRegister ? 8 : 1}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-fg" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {isRegister && <span className="text-xs text-muted">At least 8 characters.</span>}
          </label>
          {error && <div className="rounded-xl border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad">{error}</div>}
          <button className="btn btn-primary w-full py-3" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} {isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          {isRegister ? 'Already have an account? ' : 'New to MasterTyping? '}
          <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-accent hover:underline">
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </div>
    </div>
  );
}
