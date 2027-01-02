import { lazy, Suspense, useEffect, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuthStore } from '@/stores/useAuthStore';
import { useProfileStore } from '@/stores/useProfileStore';
import { getActivitySummary } from '@/utils/activity';

// Головна — карта місць зі звірятком, одна для всіх класів (26.12).
const PreschoolHome = lazy(() => import('./preschool/PreschoolHome'));

const DAILY_GOAL = 5;
import SparkBar from '@/pets/SparkBar';
import StickerBook from '@/pets/StickerBook';

export default function Hub() {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuthStore();
  const { activeProfile, progress, loadProfiles } = useProfileStore();
  const [search] = useSearchParams();
  const view: 'home' | 'awards' = search.get('view') === 'awards' ? 'awards' : 'home';

  useEffect(() => {
    if (authLoading) return;
    if (!activeProfile) {
      loadProfiles(user?.id).then(() => {
        // Немає профілю → не підставляємо фейкового «Демо», а ведемо в онбординг
        // (вибір імені/класу/аватара + діагностика рівня).
        if (!useProfileStore.getState().activeProfile) {
          navigate('/onboarding');
        }
      });
    }
  }, [authLoading, activeProfile, user, loadProfiles, navigate]);

  const pid = activeProfile?.id ?? '';
  const activity = useMemo(() => (pid ? getActivitySummary(pid) : null), [pid, view]);

  if (!activeProfile || !activity) {
    return (
      <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', fontFamily: 'var(--font-round)', fontWeight: 800, color: 'var(--c-mut)', background: 'var(--c-bg)' }}>
        Підготовка…
      </div>
    );
  }

  if (view !== 'awards') {
    return <Suspense fallback={null}><PreschoolHome /></Suspense>;
  }

  const prog = progress[activeProfile.id] ?? {};
  // ---- нагороди ----
  const distinctPlayed = Object.keys(prog).length;
  const perfectGames = Object.values(prog).filter((p) => p.stars >= 3).length;
  const badges = [
    { emo: '⭐', label: 'Перша зірка', ok: activeProfile.total_stars >= 1 },
    { emo: '🌟', label: '10 зірок', ok: activeProfile.total_stars >= 10 },
    { emo: '🏅', label: '50 зірок', ok: activeProfile.total_stars >= 50 },
    { emo: '🔥', label: 'Серія 3 дні', ok: activity.streak >= 3 },
    { emo: '🎯', label: '5 за день', ok: activity.todayCount >= DAILY_GOAL },
    { emo: '🧠', label: '5 ігор', ok: distinctPlayed >= 5 },
    { emo: '🏆', label: 'Три зірки', ok: perfectGames >= 1 },
    { emo: '🚀', label: '10 ігор', ok: distinctPlayed >= 10 },
  ];

  return (
    <div className="kids" style={{ width: '100%', height: '100%', overflowY: 'auto', background: '#FFF8EE', padding: '12px 16px 32px' }}>
      <div style={{ maxWidth: 520, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="g-iconbtn" style={{ width: 52, height: 52 }} onClick={() => navigate('/hub')} aria-label="Додому">🏠</button>
          <h1 style={{ margin: 0, fontSize: 24, fontFamily: 'var(--font-round)' }}>Нагороди · ⭐ {activeProfile.total_stars}</h1>
        </div>
        <SparkBar profileId={activeProfile.id} />
        <StickerBook key={activeProfile.id} profileId={activeProfile.id} />
        <div className="panel">
          <div className="badges">
            {badges.map((b) => (
              <div key={b.label} className={`badge${b.ok ? '' : ' lock'}`}>
                <span>{b.ok ? b.emo : <Lock size={22} strokeWidth={1.75} />}</span>
                <small>{b.label}</small>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
