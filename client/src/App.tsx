import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from '@/components/layout/Layout';
import { configureSound } from '@/lib/sound';
import { syncGuestProgress } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { useSettings } from '@/store/settings';
import HomePage from '@/pages/HomePage';
import TestPage from '@/pages/TestPage';

const LearnPage = lazy(() => import('@/pages/LearnPage'));
const LessonPage = lazy(() => import('@/pages/LessonPage'));
const GamesPage = lazy(() => import('@/pages/GamesPage'));
const GamePage = lazy(() => import('@/pages/GamePage'));
const RacePage = lazy(() => import('@/pages/RacePage'));
const DailyPage = lazy(() => import('@/pages/DailyPage'));
const LeaderboardPage = lazy(() => import('@/pages/LeaderboardPage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const AchievementsPage = lazy(() => import('@/pages/AchievementsPage'));
const SettingsPage = lazy(() => import('@/pages/SettingsPage'));
const AuthPage = lazy(() => import('@/pages/AuthPage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));

function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
    </div>
  );
}

function Boot() {
  const theme = useSettings((s) => s.theme);
  const keySound = useSettings((s) => s.keySound);
  const volume = useSettings((s) => s.volume);
  const errorSound = useSettings((s) => s.errorSound);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  }, [theme]);

  useEffect(() => {
    configureSound({ keySound, volume, errorSound });
  }, [keySound, volume, errorSound]);

  useEffect(() => {
    void useAuth
      .getState()
      .refresh()
      .then(() => syncGuestProgress());
    const online = () => void syncGuestProgress();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <Boot />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<HomePage />} />
            <Route path="test" element={<TestPage />} />
            <Route path="learn" element={<LearnPage />} />
            <Route path="learn/:lessonId" element={<LessonPage />} />
            <Route path="games" element={<GamesPage />} />
            <Route path="games/:gameId" element={<GamePage />} />
            <Route path="race" element={<RacePage />} />
            <Route path="daily" element={<DailyPage />} />
            <Route path="leaderboard" element={<LeaderboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="u/:username" element={<ProfilePage />} />
            <Route path="achievements" element={<AchievementsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="login" element={<AuthPage mode="login" />} />
            <Route path="register" element={<AuthPage mode="register" />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
