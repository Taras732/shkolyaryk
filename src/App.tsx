import { Capacitor } from '@capacitor/core';
import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Welcome from '@/pages/Welcome';
import ResetPassword from '@/pages/ResetPassword';
import Privacy from '@/pages/Privacy';
import Onboarding from '@/pages/Onboarding';
import RoleSelect from '@/pages/RoleSelect';
import Hub from '@/pages/Hub';
import ParentDashboard from '@/pages/ParentDashboard';
import GamePlayer from '@/pages/GamePlayer';
import RuleLessonPlayer from '@/pages/RuleLessonPlayer';
import Placement from '@/pages/Placement';
import DayPlan from '@/pages/DayPlan';
import AfterSchool from './pages/AfterSchool';
import Homework from './pages/Homework';
import Family from './pages/Family';
import Sheet from './pages/Sheet';
import Start from './pages/Start';
import ParentHome from './pages/ParentHome';
import { useAuthStore } from '@/stores/useAuthStore';

const Poc = lazy(() => import('./pages/poc/Poc'));
const PetsGallery = lazy(() => import('./pages/dev/PetsGallery'));
const PlacePage = lazy(() => import('./pages/preschool/PlacePage'));
// панель розробника — у vite dev і на дев-стенді (shkolyaryk-dev); на проді не показується
const DEV_HOST = typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|shkolyaryk-dev\.)/.test(window.location.hostname);
const DevNav = import.meta.env.DEV || (DEV_HOST && !Capacitor.isNativePlatform()) ? lazy(() => import('./components/DevNav')) : null;
import { runFamilySync } from '@/school/family-sync-run';

// Легасі-сторінки (Welcome/Auth/Onboarding/...) поки в телефонній рамці.
function PhoneFrame({ children }: { children: ReactNode }) {
  return <div className="app-container">{children}</div>;
}

// Ігрова частина — повноцінний веб-застосунок, адаптивний під мобілку.
function WebShell({ children }: { children: ReactNode }) {
  return <div className="web-shell">{children}</div>;
}

export default function App() {
  const initializeAuth = useAuthStore((state) => state.initialize);
  const hasSession = useAuthStore((state) => !!state.session);

  // прогрес дітей між пристроями сімʼї: щойно зʼявилась сесія (старт, вхід) — токен
  // для воркера є лише з нею; і коли застосунок знову стає видимим чи зʼявляється мережа
  useEffect(() => {
    if (hasSession) void runFamilySync();
  }, [hasSession]);

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && void runFamilySync();
    const onOnline = () => void runFamilySync();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = initializeAuth();
    return () => unsubscribe();
  }, [initializeAuth]);

  return (
    <Router>
      <Routes>
        {/* Вхід у продукт: Welcome → Auth → RoleSelect → Onboarding → Placement → Hub. */}
        {/* вхід одним екраном (09.10.2026); старі екрани — під /old/*, для відкату */}
        <Route path="/" element={<WebShell><Start /></WebShell>} />
        <Route path="/old/welcome" element={<PhoneFrame><Welcome /></PhoneFrame>} />
        <Route path="/welcome" element={<Navigate to="/" replace />} />
        {/* гостей немає: старий /auth веде на вхід поштою */}
        <Route path="/auth" element={<Navigate to="/?sheet=mail" replace />} />
        <Route path="/reset-password" element={<WebShell><ResetPassword /></WebShell>} />
        <Route path="/privacy" element={<WebShell><Privacy /></WebShell>} />
        <Route path="/role" element={<Navigate to="/" replace />} />
        <Route path="/old/role" element={<PhoneFrame><RoleSelect /></PhoneFrame>} />
        <Route path="/onboarding" element={<WebShell><Start /></WebShell>} />
        <Route path="/old/onboarding" element={<PhoneFrame><Onboarding /></PhoneFrame>} />
        {/* S1: кабінет батьків — веб-SaaS layout, як Hub/GamePlayer, а не телефонна рамка. */}
        <Route path="/parent" element={<WebShell><ParentDashboard /></WebShell>} />
        <Route path="/parents" element={<WebShell><ParentHome /></WebShell>} />
        <Route path="/hub" element={<WebShell><Hub /></WebShell>} />
        <Route path="/placement" element={<WebShell><Placement /></WebShell>} />
        <Route path="/day" element={<WebShell><DayPlan /></WebShell>} />
        <Route path="/after-school" element={<WebShell><AfterSchool /></WebShell>} />
        <Route path="/homework" element={<WebShell><Homework /></WebShell>} />
        <Route path="/family" element={<WebShell><Family /></WebShell>} />
        <Route path="/sheet/:id" element={<WebShell><Sheet /></WebShell>} />
        <Route path="/game/:id" element={<WebShell><GamePlayer /></WebShell>} />
        {/* RL1 — движок «Правило» (Direct Instruction). Крок «Правило дня» у /day прийде окремо (Фаза 2). */}
        <Route path="/rule/:id" element={<WebShell><RuleLessonPlayer /></WebShell>} />
        {/* Місце дошкілля (кімната з іграми). */}
        <Route path="/place/:id" element={<WebShell><Suspense fallback={null}><PlacePage /></Suspense></WebShell>} />
        {/* PoC анімації — лише за прямим посиланням, окремим чанком. */}
        <Route path="/poc" element={<WebShell><Suspense fallback={null}><Poc /></Suspense></WebShell>} />
        <Route path="/dev/pets" element={<Suspense fallback={null}><PetsGallery /></Suspense>} />
        {/* Невідомий URL → на головну (без білого екрана). */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {DevNav && <Suspense fallback={null}><DevNav /></Suspense>}
    </Router>
  );
}
