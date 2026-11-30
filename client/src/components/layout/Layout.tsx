import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Award,
  BarChart3,
  BookOpen,
  CalendarDays,
  Flag,
  Gamepad2,
  Keyboard,
  LogIn,
  LogOut,
  Menu,
  Settings as SettingsIcon,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { Avatar, LevelPill } from '@/components/ui/badges';
import { useProfileData } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { cn } from '@/lib/format';
import { Toaster } from './Toaster';

const NAV = [
  { to: '/test', label: 'Test', icon: Keyboard },
  { to: '/learn', label: 'Learn', icon: BookOpen },
  { to: '/games', label: 'Games', icon: Gamepad2 },
  { to: '/race', label: 'Race', icon: Flag },
  { to: '/daily', label: 'Daily', icon: CalendarDays },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
];

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn('flex items-center gap-2 font-extrabold tracking-tight', className)} aria-label="MasterTyping home">
      <img src="/favicon.svg" alt="" className="h-8 w-8" width={32} height={32} />
      <span className="text-lg">
        Master<span className="gradient-text">Typing</span>
      </span>
    </Link>
  );
}

function UserMenu() {
  const user = useAuth((s) => s.user);
  const logout = useAuth((s) => s.logout);
  const { xp, stats } = useProfileData();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button className="flex items-center gap-2 rounded-full border border-line bg-surface-2 py-1 pl-1 pr-3 hover:border-accent/50" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}>
        <Avatar emoji={user?.avatar ?? '🙂'} color={user?.avatarColor ?? '#64748b'} size={28} />
        <span className="hidden max-w-28 truncate text-sm font-semibold sm:inline">{user?.username ?? 'Guest'}</span>
        <LevelPill xp={xp} />
      </button>
      {open && (
        <div className="animate-pop-in absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-2xl border border-line bg-surface p-1.5 shadow-2xl" role="menu">
          {stats.currentStreak > 0 && <div className="px-3 py-2 text-xs text-muted">🔥 {stats.currentStreak}-day streak</div>}
          <MenuLink to="/profile" icon={User} label="My profile" onClick={() => setOpen(false)} />
          <MenuLink to="/achievements" icon={Award} label="Achievements" onClick={() => setOpen(false)} />
          <MenuLink to="/settings" icon={SettingsIcon} label="Settings" onClick={() => setOpen(false)} />
          <div className="my-1 h-px bg-line" />
          {user ? (
            <button
              className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg"
              onClick={() => {
                logout();
                setOpen(false);
                navigate('/');
              }}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          ) : (
            <MenuLink to="/login" icon={LogIn} label="Sign in / Sign up" onClick={() => setOpen(false)} />
          )}
        </div>
      )}
    </div>
  );
}

function MenuLink({ to, icon: Icon, label, onClick }: { to: string; icon: typeof User; label: string; onClick: () => void }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-fg" role="menuitem">
      <Icon className="h-4 w-4" /> {label}
    </Link>
  );
}

function Navbar() {
  const user = useAuth((s) => s.user);
  const [mobile, setMobile] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setMobile(false);
  }, [loc.pathname]);
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-bg/75 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Logo />
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn('flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors', isActive ? 'bg-accent/15 text-accent' : 'text-muted hover:text-fg')
              }
            >
              <Icon className="h-4 w-4" /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {!user && (
            <Link to="/register" className="btn btn-primary btn-sm hidden sm:inline-flex">
              Sign up free
            </Link>
          )}
          <UserMenu />
          <button className="btn btn-ghost btn-sm lg:hidden" onClick={() => setMobile((v) => !v)} aria-label="Open menu">
            {mobile ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {mobile && (
        <nav className="grid grid-cols-3 gap-2 border-t border-line px-4 py-3 lg:hidden" aria-label="Mobile">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => cn('flex flex-col items-center gap-1 rounded-xl p-2 text-xs font-semibold', isActive ? 'bg-accent/15 text-accent' : 'text-muted')}
            >
              <Icon className="h-5 w-5" /> {label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-16 border-t border-line/60">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-muted sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3">
          <Logo />
          <p>Learn touch typing, race your friends and climb the global ranks. Free, forever.</p>
        </div>
        <div>
          <div className="mb-2 font-semibold text-fg">Practice</div>
          <ul className="space-y-1.5">
            <li><Link className="hover:text-fg" to="/test">Typing test</Link></li>
            <li><Link className="hover:text-fg" to="/learn">Touch typing lessons</Link></li>
            <li><Link className="hover:text-fg" to="/daily">Daily challenge</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-2 font-semibold text-fg">Play</div>
          <ul className="space-y-1.5">
            <li><Link className="hover:text-fg" to="/games">Typing games</Link></li>
            <li><Link className="hover:text-fg" to="/race">Live multiplayer race</Link></li>
            <li><Link className="hover:text-fg" to="/leaderboard">Leaderboards</Link></li>
          </ul>
        </div>
        <div>
          <div className="mb-2 font-semibold text-fg">You</div>
          <ul className="space-y-1.5">
            <li><Link className="hover:text-fg" to="/profile">Profile & stats</Link></li>
            <li><Link className="hover:text-fg" to="/achievements">Achievements</Link></li>
            <li><Link className="hover:text-fg" to="/settings">Settings & themes</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/60 py-4 text-center text-xs text-muted">
        <BarChart3 className="mr-1 inline h-3.5 w-3.5" /> © {new Date().getFullYear()} MasterTyping. Made for people who love the sound of a keyboard.
      </div>
    </footer>
  );
}

export function Layout() {
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [loc.pathname]);
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Navbar />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <Toaster />
    </div>
  );
}
