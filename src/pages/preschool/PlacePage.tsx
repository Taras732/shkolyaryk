import { setChildItem } from '@/utils/child-storage';
import { useEffect, useState } from 'react';
import BottomNav from './BottomNav';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'motion/react';
import { getGame } from '@/games/registry';
import { sayUk } from '@/games/shared/uk-audio';
import { useProfileStore } from '@/stores/useProfileStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { placesFor } from './placesFor';

/**
 * Місце дошкілля: ігри великими картинками, по 6 на сторінці зі свайпом (без скролу).
 * Тап по картинці — спершу звучить назва, другий тап — гра.
 */
const PER_PAGE = 6;

export default function PlacePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { activeProfile, loadProfiles } = useProfileStore();
  const { user } = useAuthStore();
  useEffect(() => { if (!activeProfile) loadProfiles(user?.id); }, [activeProfile, user, loadProfiles]);
  const place = activeProfile ? placesFor(activeProfile).find((p) => p.id === id) : undefined;
  const [page, setPage] = useState(0);
  const [x0, setX0] = useState<number | null>(null);

  useEffect(() => { if (place) sayUk(`pre.hello.${place.id}`, place.hello); }, [place?.id]);
  // мова стежки (лише там, де є англійська): ?lang=en або останній вибір
  const [lang, setLang] = useState<'uk' | 'en'>(() => {
    if (new URLSearchParams(window.location.search).get('lang') === 'en') return 'en';
    try { return localStorage.getItem(`shk.lang.${id}`) === 'en' ? 'en' : 'uk'; } catch { return 'uk'; }
  });
  const pickLang = (l: 'uk' | 'en') => {
    setLang(l);
    setPage(0);
    try { setChildItem(id, `shk.lang.${id}`, l); } catch { /* не запамʼятали — не біда */ }
  };
  if (!place) return null;

  const games = (lang === 'en' && place.en ? place.en : place.games).map(getGame).filter(Boolean);
  const pages = Array.from({ length: Math.max(1, Math.ceil(games.length / PER_PAGE)) }, (_, i) => games.slice(i * PER_PAGE, i * PER_PAGE + PER_PAGE));
  const big = { fontFamily: 'var(--font-round)', fontWeight: 900 } as const;

  // тап — одразу в гру; назва звучить по дорозі (рішення 09.10: без «натисни ще раз»)
  const tap = (gid: string, title: string) => {
    // назву не вимовляємо: гра оголошує завдання сама (інакше двічі одне й те саме, 09.10)
    void title;
    navigate(`/game/${gid}?from=${place!.id}`);
  };

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', background: '#FFF8EE', overflow: 'hidden' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px 6px', maxWidth: 640, width: '100%', margin: '0 auto' }}>
        <motion.button whileTap={{ scale: 0.9 }} onClick={() => navigate('/hub')} aria-label="Додому"
          style={{ width: 46, height: 46, borderRadius: 14, border: 0, background: '#fff', fontSize: 22, boxShadow: '0 5px 0 #F1E3CF', cursor: 'pointer' }}>🏠</motion.button>
        <div style={{ ...big, flex: 1, fontSize: 20, color: 'var(--c-ink)' }}>{place.title}</div>
        {place.image ? <img src={place.image} alt="" style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 16, background: '#fff', boxShadow: '0 4px 0 #F1E3CF' }} /> : <span style={{ fontSize: 40 }}>{place.emoji}</span>}
      </div>

      {/* мова стежки — лише на місцях з англійською (Острів Слів) */}
      {place.en && (
        <div style={{ maxWidth: 640, width: '100%', margin: '0 auto', padding: '2px 16px 6px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', background: '#fff', borderRadius: 18, padding: 4, boxShadow: '0 4px 0 #F1E3CF' }}>
            {([['uk', 'Українська'], ['en', 'English']] as const).map(([l, t]) => (
              <button key={l} onClick={() => pickLang(l)}
                style={{ ...big, border: 0, borderRadius: 14, padding: '10px 0', fontSize: 16, cursor: 'pointer', background: lang === l ? '#FFE7CF' : 'transparent', color: lang === l ? '#C2620A' : '#B9A88F' }}>
                {t}
              </button>
            ))}
          </div>
        </div>
      )}

      {games.length === 0 ? (
        <div style={{ ...big, flex: 1, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 24, fontSize: 20, color: 'var(--c-ink)', opacity: 0.7 }}>
          <div><div style={{ fontSize: 80 }}>{place.emoji}</div>{place.hello}</div>
        </div>
      ) : (
        <div
          style={{ flex: 1, minHeight: 0, overflow: 'hidden', padding: '8px 0', maxWidth: 640, width: '100%', margin: '0 auto', touchAction: 'pan-y' }}
          onPointerDown={(e) => setX0(e.clientX)}
          onPointerUp={(e) => {
            if (x0 === null) return;
            const dx = e.clientX - x0;
            setX0(null);
            if (Math.abs(dx) > 40) setPage((p) => Math.max(0, Math.min(pages.length - 1, p + (dx < 0 ? 1 : -1))));
          }}
        >
          <div style={{ display: 'flex', height: '100%', transform: `translateX(${-page * 100}%)`, transition: 'transform .35s cubic-bezier(.3,.7,.3,1)' }}>
            {pages.map((pg, i) => (
              <div key={i} style={{ flex: 'none', width: '100%', height: '100%', boxSizing: 'border-box', padding: '0 16px', display: 'grid', gridTemplateColumns: '1fr 1fr', gridTemplateRows: 'repeat(3, 1fr)', gap: 12 }}>
                {pg.map((g) => g && (
                  <motion.button key={g.id} whileTap={{ scale: 0.94 }} onClick={() => tap(g.id, g.title)}
                    style={{ border: 0, borderRadius: 26, background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4, cursor: 'pointer', boxShadow: '0 5px 0 #F1E3CF', minHeight: 0 }}>
                    {g.image
                      ? <img src={g.image} alt="" draggable={false} style={{ width: '78%', flex: 1, minHeight: 0, objectFit: 'contain', mixBlendMode: 'multiply' }} />
                      : <span style={{ fontSize: 76, lineHeight: 1 }}>{g.icon}</span>}
                    <span style={{ ...big, fontSize: 17, color: 'var(--c-ink)', textAlign: 'center', lineHeight: 1.15, padding: '0 6px' }}>{g.title}</span>
                  </motion.button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {pages.length > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, padding: '6px 0 calc(14px + env(safe-area-inset-bottom))' }}>
          {pages.map((_, i) => (
            <button key={i} onClick={() => setPage(i)} aria-label={`Сторінка ${i + 1}`}
              style={{ width: i === page ? 24 : 10, height: 10, borderRadius: 9, border: 0, padding: 0, background: i === page ? '#F08A24' : '#EED9BF', cursor: 'pointer' }} />
          ))}
        </div>
      )}
      <BottomNav />
    </div>
  );
}
